-- Separate clinical and nutrition practice, assign paid programs safely, and
-- keep deferred customer actions disabled at the database boundary.

CREATE TYPE public.practitioner_type AS ENUM ('doctor', 'nutritionist');
CREATE TYPE public.program_assignment_status AS ENUM ('pending', 'assigned', 'not_required');

ALTER TABLE public.practitioner_details
    ADD COLUMN practitioner_type public.practitioner_type NOT NULL DEFAULT 'doctor';

-- Existing profiles that have already been assigned to paid nutrition programs
-- are the only safe legacy signal that they are nutritionists.
UPDATE public.practitioner_details AS practitioner
SET practitioner_type = 'nutritionist'
WHERE EXISTS (
    SELECT 1 FROM public.program_enrolments AS enrolment
    WHERE enrolment.dietitian_id = practitioner.id
);

ALTER TABLE public.program_enrolments
    ADD COLUMN assignment_status public.program_assignment_status NOT NULL DEFAULT 'pending',
    ADD COLUMN assigned_at TIMESTAMPTZ;

UPDATE public.program_enrolments
SET assignment_status = CASE
        WHEN dietitian_id IS NOT NULL THEN 'assigned'::public.program_assignment_status
        WHEN status = 'active' THEN 'pending'::public.program_assignment_status
        ELSE 'not_required'::public.program_assignment_status
    END,
    assigned_at = CASE WHEN dietitian_id IS NOT NULL THEN created_at ELSE NULL END;

ALTER TABLE public.program_enrolments
    ADD CONSTRAINT program_enrolments_assignment_consistent_check
    CHECK (
        (assignment_status = 'assigned' AND dietitian_id IS NOT NULL AND assigned_at IS NOT NULL)
        OR (assignment_status IN ('pending', 'not_required') AND dietitian_id IS NULL AND assigned_at IS NULL)
    );

CREATE INDEX program_enrolments_assignment_queue_idx
    ON public.program_enrolments (assignment_status, created_at DESC)
    WHERE status = 'active';

-- Program enrolment updates go through the capacity-aware assignment and
-- payment-fulfilment RPCs rather than unrestricted admin table writes.
DROP POLICY IF EXISTS "Admin full access" ON public.program_enrolments;
CREATE POLICY "Admins read all program enrolments" ON public.program_enrolments
    FOR SELECT TO authenticated
    USING (public.current_user_role() = 'admin');

CREATE TABLE public.portal_operations_settings (
    id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
    monthly_nutrition_capacity INTEGER NOT NULL DEFAULT 100 CHECK (monthly_nutrition_capacity >= 0),
    consultations_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    shop_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.portal_operations_settings (id)
VALUES (TRUE)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.portal_operations_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read portal operations settings"
    ON public.portal_operations_settings
    FOR SELECT TO authenticated
    USING (public.current_user_role() = 'admin');
GRANT SELECT ON public.portal_operations_settings TO authenticated;

CREATE OR REPLACE FUNCTION public.customer_feature_enabled(p_feature TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT CASE p_feature
        WHEN 'consultations' THEN COALESCE((SELECT consultations_enabled FROM public.portal_operations_settings WHERE id), FALSE)
        WHEN 'shop' THEN COALESCE((SELECT shop_enabled FROM public.portal_operations_settings WHERE id), FALSE)
        ELSE FALSE
    END
$$;
REVOKE ALL ON FUNCTION public.customer_feature_enabled(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.customer_feature_enabled(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_customer_feature_flags()
RETURNS TABLE (consultations_enabled BOOLEAN, shop_enabled BOOLEAN)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF public.current_user_role() IS DISTINCT FROM 'patient' THEN
        RAISE EXCEPTION 'Only customers can read customer feature availability';
    END IF;
    RETURN QUERY
    SELECT settings.consultations_enabled, settings.shop_enabled
    FROM public.portal_operations_settings AS settings
    WHERE settings.id = TRUE;
END;
$$;
REVOKE ALL ON FUNCTION public.get_customer_feature_flags() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_customer_feature_flags() TO authenticated;

-- Admins can read operational rows; all writes go through checked RPCs below.
CREATE TABLE public.program_enrolment_fulfilments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id TEXT NOT NULL UNIQUE,
    payment_id TEXT NOT NULL UNIQUE,
    enrolment_id UUID REFERENCES public.program_enrolments(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.program_enrolment_fulfilments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.program_enrolment_fulfilments FROM anon, authenticated;
GRANT ALL ON public.program_enrolment_fulfilments TO service_role;

CREATE OR REPLACE FUNCTION public.fulfill_program_enrolment_from_payment(
    p_order_id TEXT,
    p_payment_id TEXT
)
RETURNS TABLE (
    enrolment_id UUID,
    assignment_status public.program_assignment_status,
    dietitian_id UUID,
    duplicate BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_order public.razorpay_order_logs;
    v_payment_status public.payment_status;
    v_patient_id UUID;
    v_program_id UUID;
    v_enrolment_id UUID;
    v_dietitian_id UUID;
    v_assignment_status public.program_assignment_status;
    v_existing_order TEXT;
    v_existing_payment TEXT;
    v_capacity INTEGER;
    v_assigned_this_month INTEGER;
    v_month_start TIMESTAMPTZ := date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
    v_program_duration INTEGER;
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Only the payment service can fulfil a program order';
    END IF;
    IF p_order_id IS NULL OR btrim(p_order_id) = ''
       OR p_payment_id IS NULL OR btrim(p_payment_id) = '' THEN
        RAISE EXCEPTION 'Payment order and payment IDs are required';
    END IF;

    -- Match refund reconciliation lock order: payment advisory lock, transaction
    -- row, then order-log row. A refund cannot complete between validation and
    -- enrollment creation.
    PERFORM pg_advisory_xact_lock(hashtextextended(p_payment_id, 0));
    SELECT transaction.status INTO v_payment_status
    FROM public.payment_transactions AS transaction
    WHERE transaction.gateway = 'razorpay'
      AND transaction.gateway_payment_id = p_payment_id
      AND transaction.gateway_order_id = p_order_id
    FOR UPDATE;
    IF NOT FOUND OR v_payment_status NOT IN ('captured', 'refund_review') THEN
        RAISE EXCEPTION 'Captured or refund-review payment transaction does not match the program order';
    END IF;

    SELECT * INTO v_order
    FROM public.razorpay_order_logs AS order_log
    WHERE order_log.order_id = p_order_id
    FOR UPDATE;
    IF NOT FOUND
       OR v_order.entity_type IS DISTINCT FROM 'program'
       OR v_order.user_id IS NULL
       OR v_order.entity_id IS NULL
       OR v_order.captured_payment_id IS DISTINCT FROM p_payment_id
       OR v_order.status NOT IN ('captured', 'fulfilled', 'refund_review') THEN
        RAISE EXCEPTION 'Captured program order does not match the payment';
    END IF;
    v_patient_id := v_order.user_id;
    v_program_id := v_order.entity_id;

    -- Keep the payment identity after a lawful patient-record erasure. The
    -- enrollment link is nullable so its foreign key never blocks that request.
    SELECT fulfilment.order_id, fulfilment.payment_id, fulfilment.enrolment_id
    INTO v_existing_order, v_existing_payment, v_enrolment_id
    FROM public.program_enrolment_fulfilments AS fulfilment
    WHERE fulfilment.order_id = p_order_id OR fulfilment.payment_id = p_payment_id
    LIMIT 1;
    IF FOUND THEN
        IF v_existing_order <> p_order_id OR v_existing_payment <> p_payment_id THEN
            RAISE EXCEPTION 'Payment identity conflicts with an existing program fulfilment';
        END IF;
        IF v_enrolment_id IS NULL THEN
            RETURN QUERY SELECT NULL::UUID, NULL::public.program_assignment_status, NULL::UUID, TRUE;
            RETURN;
        END IF;
        SELECT enrolment.assignment_status, enrolment.dietitian_id
        INTO v_assignment_status, v_dietitian_id
        FROM public.program_enrolments AS enrolment
        WHERE enrolment.id = v_enrolment_id;
        RETURN QUERY SELECT v_enrolment_id, v_assignment_status, v_dietitian_id, TRUE;
        RETURN;
    END IF;
    IF v_order.status <> 'captured' THEN
        RAISE EXCEPTION 'Fulfilled program order is missing its fulfilment record';
    END IF;

    -- Serialize same-patient/program retries and capacity decisions.
    PERFORM pg_advisory_xact_lock(hashtextextended(v_patient_id::TEXT || ':' || v_program_id::TEXT, 0));

    SELECT monthly_nutrition_capacity INTO v_capacity
    FROM public.portal_operations_settings WHERE id = TRUE FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Portal operations settings are missing';
    END IF;

    SELECT enrolment.id, enrolment.dietitian_id, enrolment.assignment_status
    INTO v_enrolment_id, v_dietitian_id, v_assignment_status
    FROM public.program_enrolments AS enrolment
    WHERE enrolment.patient_id = v_patient_id
      AND enrolment.program_id = v_program_id
      AND enrolment.status = 'active'
      AND enrolment.expires_at > now()
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
        -- An expired row still marked active should not block a legitimate renewal.
        UPDATE public.program_enrolments
        SET status = 'completed',
            assignment_status = CASE WHEN dietitian_id IS NULL
                THEN 'not_required'::public.program_assignment_status
                ELSE 'assigned'::public.program_assignment_status END
        WHERE patient_id = v_patient_id AND program_id = v_program_id
          AND status = 'active' AND expires_at <= now();

        -- Once payment is captured, deactivating the catalog entry must not
        -- invalidate an order that was already created. Honor the captured
        -- order while the program record still exists.
        SELECT duration_days INTO v_program_duration
        FROM public.programs WHERE id = v_program_id FOR UPDATE;
        IF NOT FOUND THEN
            INSERT INTO public.payment_refund_reviews (gateway_payment_id, gateway_order_id, user_id, reason)
            VALUES (
                p_payment_id,
                p_order_id,
                v_patient_id,
                'A program payment was captured after its program record was removed. Refund review is required.'
            )
            ON CONFLICT (gateway_payment_id) DO NOTHING;
            UPDATE public.razorpay_order_logs
            SET status = 'refund_review'
            WHERE order_id = p_order_id AND captured_payment_id = p_payment_id AND status = 'captured';
            IF NOT FOUND THEN
                RAISE EXCEPTION 'Captured program order could not be moved to refund review';
            END IF;
            INSERT INTO public.program_enrolment_fulfilments (order_id, payment_id, enrolment_id)
            VALUES (p_order_id, p_payment_id, NULL);
            RETURN QUERY SELECT NULL::UUID, NULL::public.program_assignment_status, NULL::UUID, FALSE;
            RETURN;
        END IF;

        SELECT count(*)::INTEGER INTO v_assigned_this_month
        FROM public.program_enrolments AS enrolment
        WHERE enrolment.assignment_status = 'assigned' AND enrolment.assigned_at >= v_month_start;

        IF v_assigned_this_month < v_capacity THEN
            SELECT practitioner.id INTO v_dietitian_id
            FROM public.practitioner_details AS practitioner
            JOIN public.profiles AS profile ON profile.id = practitioner.id
            WHERE practitioner.practitioner_type = 'nutritionist'
              AND practitioner.is_active
              AND practitioner.verification_status = 'verified'
              AND profile.role = 'practitioner'
            ORDER BY (
                SELECT count(*) FROM public.program_enrolments AS assigned
                WHERE assigned.dietitian_id = practitioner.id
                  AND assigned.assignment_status = 'assigned'
                  AND assigned.assigned_at >= v_month_start
            ), practitioner.id
            LIMIT 1 FOR UPDATE OF practitioner SKIP LOCKED;
        END IF;

        v_assignment_status := CASE WHEN v_dietitian_id IS NULL
            THEN 'pending'::public.program_assignment_status
            ELSE 'assigned'::public.program_assignment_status END;

        INSERT INTO public.program_enrolments (
            patient_id, program_id, dietitian_id, started_at, expires_at,
            status, assignment_status, assigned_at
        ) VALUES (
            v_patient_id, v_program_id, v_dietitian_id, now(),
            now() + make_interval(days => v_program_duration), 'active',
            v_assignment_status, CASE WHEN v_dietitian_id IS NULL THEN NULL ELSE now() END
        ) RETURNING id INTO v_enrolment_id;
    ELSE
        -- This payment did not create a new term: the patient already has an
        -- active term for the same program. Keep the payment auditable and
        -- route it to the existing refund-review workflow.
        INSERT INTO public.payment_refund_reviews (gateway_payment_id, gateway_order_id, user_id, reason)
        VALUES (
            p_payment_id,
            p_order_id,
            v_patient_id,
            'A program payment was captured while an active enrolment already existed. No additional term was granted; refund review is required.'
        )
        ON CONFLICT (gateway_payment_id) DO NOTHING;
        UPDATE public.razorpay_order_logs
        SET status = 'refund_review'
        WHERE order_id = p_order_id AND captured_payment_id = p_payment_id AND status = 'captured';
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Captured program order could not be moved to refund review';
        END IF;
        INSERT INTO public.program_enrolment_fulfilments (order_id, payment_id, enrolment_id)
        VALUES (p_order_id, p_payment_id, NULL);
        RETURN QUERY SELECT NULL::UUID, NULL::public.program_assignment_status, NULL::UUID, FALSE;
        RETURN;
    END IF;

    INSERT INTO public.program_enrolment_fulfilments (order_id, payment_id, enrolment_id)
    VALUES (p_order_id, p_payment_id, v_enrolment_id);

    RETURN QUERY SELECT v_enrolment_id, v_assignment_status, v_dietitian_id, FALSE;
END;
$$;
REVOKE ALL ON FUNCTION public.fulfill_program_enrolment_from_payment(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fulfill_program_enrolment_from_payment(TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_assign_program_nutritionist(
    p_enrolment_id UUID,
    p_nutritionist_id UUID
)
RETURNS public.program_enrolments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_enrolment public.program_enrolments;
    v_capacity INTEGER;
    v_assigned_this_month INTEGER;
    v_month_start TIMESTAMPTZ := date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
BEGIN
    IF public.current_user_role() IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'Only admins can assign nutritionists';
    END IF;

    PERFORM 1 FROM public.portal_operations_settings WHERE id = TRUE FOR UPDATE;
    SELECT monthly_nutrition_capacity INTO v_capacity
    FROM public.portal_operations_settings WHERE id = TRUE;

    PERFORM practitioner.id FROM public.practitioner_details AS practitioner
    JOIN public.profiles AS profile ON profile.id = practitioner.id
    WHERE practitioner.id = p_nutritionist_id
      AND practitioner.practitioner_type = 'nutritionist'
      AND practitioner.is_active
      AND practitioner.verification_status = 'verified'
      AND profile.role = 'practitioner'
    FOR UPDATE OF practitioner;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Choose an active, verified nutritionist';
    END IF;

    SELECT * INTO v_enrolment FROM public.program_enrolments
    WHERE id = p_enrolment_id FOR UPDATE;
    IF NOT FOUND OR v_enrolment.status <> 'active' OR v_enrolment.expires_at <= now() THEN
        RAISE EXCEPTION 'Only active program enrolments can be assigned';
    END IF;

    IF v_enrolment.assignment_status IN ('pending', 'not_required') THEN
        SELECT count(*)::INTEGER INTO v_assigned_this_month
        FROM public.program_enrolments
        WHERE assignment_status = 'assigned' AND assigned_at >= v_month_start;
        IF v_assigned_this_month >= v_capacity THEN
            RAISE EXCEPTION 'Monthly nutrition capacity is full; increase the limit before assigning more clients';
        END IF;
    END IF;

    UPDATE public.program_enrolments
    SET dietitian_id = p_nutritionist_id,
        assignment_status = 'assigned',
        assigned_at = CASE WHEN assignment_status IN ('pending', 'not_required') THEN now() ELSE assigned_at END
    WHERE id = p_enrolment_id
    RETURNING * INTO v_enrolment;
    RETURN v_enrolment;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_assign_program_nutritionist(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_assign_program_nutritionist(UUID, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_portal_operations_settings(
    p_monthly_nutrition_capacity INTEGER,
    p_consultations_enabled BOOLEAN,
    p_shop_enabled BOOLEAN
)
RETURNS public.portal_operations_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_settings public.portal_operations_settings;
    v_assigned_this_month INTEGER;
    v_month_start TIMESTAMPTZ := date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
BEGIN
    IF public.current_user_role() IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'Only admins can update portal operations settings';
    END IF;
    IF p_monthly_nutrition_capacity IS NULL OR p_monthly_nutrition_capacity < 0 THEN
        RAISE EXCEPTION 'Monthly capacity must be zero or greater';
    END IF;

    PERFORM 1 FROM public.portal_operations_settings WHERE id = TRUE FOR UPDATE;
    SELECT count(*)::INTEGER INTO v_assigned_this_month
    FROM public.program_enrolments
    WHERE assignment_status = 'assigned' AND assigned_at >= v_month_start;
    IF p_monthly_nutrition_capacity < v_assigned_this_month THEN
        RAISE EXCEPTION 'Monthly capacity cannot be lower than the number already assigned this month';
    END IF;

    UPDATE public.portal_operations_settings
    SET monthly_nutrition_capacity = p_monthly_nutrition_capacity,
        consultations_enabled = p_consultations_enabled,
        shop_enabled = p_shop_enabled,
        updated_at = now()
    WHERE id = TRUE
    RETURNING * INTO v_settings;
    RETURN v_settings;
END;
$$;
REVOKE ALL ON FUNCTION public.update_portal_operations_settings(INTEGER, BOOLEAN, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_portal_operations_settings(INTEGER, BOOLEAN, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.protect_practitioner_type()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF NEW.practitioner_type IS DISTINCT FROM OLD.practitioner_type
       AND auth.role() IS DISTINCT FROM 'service_role'
       AND public.current_user_role() IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'Only admins can change practitioner type';
    END IF;
    IF OLD.practitioner_type = 'nutritionist' AND NEW.practitioner_type = 'doctor'
       AND EXISTS (
           SELECT 1 FROM public.program_enrolments AS enrolment
           WHERE enrolment.dietitian_id = OLD.id
             AND enrolment.status = 'active'
             AND enrolment.expires_at > now()
       ) THEN
        RAISE EXCEPTION 'Reassign active nutrition clients before changing this practice type';
    END IF;
    IF OLD.is_active AND NOT NEW.is_active AND EXISTS (
        SELECT 1 FROM public.program_enrolments AS enrolment
        WHERE enrolment.dietitian_id = OLD.id
          AND enrolment.status = 'active'
          AND enrolment.expires_at > now()
    ) THEN
        RAISE EXCEPTION 'Reassign active nutrition clients before deactivating this practitioner';
    END IF;
    IF OLD.practitioner_type = 'nutritionist'
       AND OLD.verification_status = 'verified'
       AND NEW.verification_status IS DISTINCT FROM 'verified'
       AND EXISTS (
           SELECT 1 FROM public.program_enrolments AS enrolment
           WHERE enrolment.dietitian_id = OLD.id
             AND enrolment.status = 'active'
             AND enrolment.expires_at > now()
       ) THEN
        RAISE EXCEPTION 'Reassign active nutrition clients before changing verification status';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER protect_practitioner_type_change
    BEFORE UPDATE OF practitioner_type, is_active, verification_status ON public.practitioner_details
    FOR EACH ROW EXECUTE FUNCTION public.protect_practitioner_type();

CREATE OR REPLACE FUNCTION public.enforce_program_nutritionist_assignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF NEW.assignment_status = 'assigned'
       AND (TG_OP = 'INSERT'
            OR NEW.dietitian_id IS DISTINCT FROM OLD.dietitian_id
            OR NEW.assignment_status IS DISTINCT FROM OLD.assignment_status) THEN
        IF NEW.dietitian_id IS NULL OR NOT EXISTS (
            SELECT 1 FROM public.practitioner_details AS practitioner
            JOIN public.profiles AS profile ON profile.id = practitioner.id
            WHERE practitioner.id = NEW.dietitian_id
              AND practitioner.practitioner_type = 'nutritionist'
              AND practitioner.is_active
              AND practitioner.verification_status = 'verified'
              AND profile.role = 'practitioner'
        ) THEN
            RAISE EXCEPTION 'Program clients can only be assigned to an active, verified nutritionist';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER validate_program_nutritionist_assignment
    BEFORE INSERT OR UPDATE OF dietitian_id, assignment_status ON public.program_enrolments
    FOR EACH ROW EXECUTE FUNCTION public.enforce_program_nutritionist_assignment();

-- Preserve the practitioner data boundary while allowing assigned nutritionists
-- to see the client profile needed for their program work.
DROP POLICY IF EXISTS "Profiles read own or assigned patient" ON public.profiles;
DROP POLICY IF EXISTS "Profiles read own or confirmed patient" ON public.profiles;
CREATE POLICY "Profiles read own or confirmed patient" ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = (SELECT auth.uid()) OR (
            public.current_user_role() = 'practitioner' AND (
                EXISTS (
                    SELECT 1 FROM public.consultations AS consultation
                    WHERE consultation.patient_id = profiles.id
                      AND consultation.doctor_id = (SELECT auth.uid())
                      AND consultation.booking_status = 'confirmed'
                ) OR EXISTS (
                    SELECT 1 FROM public.program_enrolments AS enrolment
                    WHERE enrolment.patient_id = profiles.id
                      AND enrolment.dietitian_id = (SELECT auth.uid())
                      AND enrolment.assignment_status = 'assigned'
                      AND enrolment.status = 'active'
                      AND enrolment.expires_at > now()
                )
            )
        )
    );

-- A patient may not send program messages until an assigned nutritionist is
-- available, even if they call PostgREST directly instead of using the UI.
DROP POLICY IF EXISTS "Participants send active program messages" ON public.program_messages;
CREATE POLICY "Participants send active program messages" ON public.program_messages
    FOR INSERT TO authenticated
    WITH CHECK (sender_id = (SELECT auth.uid()) AND EXISTS (
        SELECT 1 FROM public.program_enrolments AS enrolment
        WHERE enrolment.id = program_messages.enrolment_id
          AND enrolment.assignment_status = 'assigned'
          AND ((enrolment.patient_id = (SELECT auth.uid()) AND public.current_user_role() = 'patient')
            OR (enrolment.dietitian_id = (SELECT auth.uid()) AND public.current_user_role() = 'practitioner'))
          AND enrolment.status = 'active'
          AND now() <= enrolment.expires_at
    ));

-- Enforce deferred customer features on direct data paths as well as RPCs.
DROP POLICY IF EXISTS "Patients read active products" ON public.products;
CREATE POLICY "Patients read active products" ON public.products
    FOR SELECT TO authenticated
    USING (is_active AND public.current_user_role() = 'patient' AND public.customer_feature_enabled('shop'));

DROP POLICY IF EXISTS "Patients manage their own cart" ON public.cart_items;
DROP POLICY IF EXISTS "Patients manage own cart" ON public.cart_items;
CREATE POLICY "Patients manage own cart" ON public.cart_items
    FOR ALL TO authenticated
    USING (patient_id = (SELECT auth.uid()) AND public.current_user_role() = 'patient' AND public.customer_feature_enabled('shop'))
    WITH CHECK (patient_id = (SELECT auth.uid()) AND public.current_user_role() = 'patient' AND public.customer_feature_enabled('shop'));

DROP POLICY IF EXISTS "Patients read future open slots" ON public.consultation_slots;
CREATE POLICY "Patients read future open slots" ON public.consultation_slots
    FOR SELECT TO authenticated
    USING (NOT is_booked AND start_time > now() AND public.current_user_role() = 'patient'
        AND public.customer_feature_enabled('consultations'));

CREATE OR REPLACE FUNCTION public.enforce_customer_feature_gate()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF auth.role() = 'service_role' OR public.current_user_role() = 'admin' THEN
        RETURN NEW;
    END IF;
    IF TG_TABLE_NAME = 'consultations' AND NOT public.customer_feature_enabled('consultations') THEN
        RAISE EXCEPTION 'Consultation booking is temporarily unavailable';
    END IF;
    IF TG_TABLE_NAME = 'orders' AND NOT public.customer_feature_enabled('shop') THEN
        RAISE EXCEPTION 'The wellness shop is temporarily unavailable';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER gate_customer_consultation_booking
    BEFORE INSERT ON public.consultations
    FOR EACH ROW EXECUTE FUNCTION public.enforce_customer_feature_gate();
CREATE TRIGGER gate_customer_shop_orders
    BEFORE INSERT ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.enforce_customer_feature_gate();
