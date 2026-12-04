-- Shop checkout in one transaction.
-- The browser keeps its cart in localStorage, so it sends only product ids and quantities.
-- This function saves those lines to cart_items, then calls place_shop_order, which prices from
-- products, checks stock, writes orders and order_items, and clears the cart. Any failure rolls
-- back the cart save as well, so the patient's server cart never ends up half-replaced.

CREATE OR REPLACE FUNCTION public.place_shop_order_from_lines(
    p_lines JSONB,
    p_shipping_address TEXT
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_patient_id UUID := auth.uid();
BEGIN
    IF v_patient_id IS NULL OR public.current_user_role() IS DISTINCT FROM 'patient' THEN
        RAISE EXCEPTION 'Only signed-in patients can place a shop order';
    END IF;

    IF jsonb_typeof(p_lines) IS DISTINCT FROM 'array' OR jsonb_array_length(p_lines) = 0 THEN
        RAISE EXCEPTION 'Cart is empty';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(p_lines) AS line
        WHERE jsonb_typeof(line) IS DISTINCT FROM 'object'
           OR jsonb_typeof(line -> 'product_id') IS DISTINCT FROM 'string'
           OR jsonb_typeof(line -> 'quantity') IS DISTINCT FROM 'number'
           OR (line ->> 'quantity')::NUMERIC <> trunc((line ->> 'quantity')::NUMERIC)
           OR (line ->> 'quantity')::NUMERIC < 1
    ) THEN
        RAISE EXCEPTION 'Each cart line needs a product id and a whole-number quantity of at least 1';
    END IF;

    DELETE FROM public.cart_items WHERE patient_id = v_patient_id;

    INSERT INTO public.cart_items (patient_id, product_id, quantity)
    SELECT v_patient_id, requested.product_id, SUM(requested.quantity)::INT
    FROM (
        SELECT (line ->> 'product_id')::UUID AS product_id,
               (line ->> 'quantity')::NUMERIC AS quantity
        FROM jsonb_array_elements(p_lines) AS line
    ) AS requested
    GROUP BY requested.product_id;

    RETURN public.place_shop_order(v_patient_id, p_shipping_address);
END;
$$;

REVOKE ALL ON FUNCTION public.place_shop_order_from_lines(JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_shop_order_from_lines(JSONB, TEXT) TO authenticated;
