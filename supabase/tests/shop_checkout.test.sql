-- Database checks for shop checkout and order access.
-- Needs every migration and supabase/seed.sql applied. Run with:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/shop_checkout.test.sql
-- Everything runs in one transaction that is rolled back, so the seed data is left unchanged.
-- Any failed check raises an exception, which stops psql with a non-zero exit code.

BEGIN;

-- Switch the session to a signed-in user (or anon) the way PostgREST does per request.
CREATE OR REPLACE FUNCTION pg_temp.act_as(p_user UUID, p_role TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::TEXT, true);
  EXECUTE format('SET ROLE %I', p_role);
END $$;

-- Passes only if the statement fails with an error matching p_pattern.
CREATE OR REPLACE FUNCTION pg_temp.expect_error(p_sql TEXT, p_pattern TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ~* p_pattern THEN RETURN; END IF;
    RAISE EXCEPTION 'wrong error for [%]: "%" (expected /%/)', p_sql, SQLERRM, p_pattern;
  END;
  RAISE EXCEPTION 'expected an error matching /%/ but the statement succeeded: %', p_pattern, p_sql;
END $$;

-- One cart line for a seeded product, identified by SKU.
CREATE OR REPLACE FUNCTION pg_temp.product_line(p_sku TEXT, p_quantity NUMERIC) RETURNS JSONB
LANGUAGE sql AS $$
  SELECT jsonb_build_object('product_id', (SELECT id FROM public.products WHERE sku = p_sku), 'quantity', p_quantity)
$$;

-- Customer ordering is deliberately disabled by default. Enable it only inside this
-- rollback-only test so the successful checkout path can be exercised safely.
SELECT pg_temp.act_as('00000000-0000-4000-8000-00000000ad31', 'authenticated');
SELECT public.update_portal_operations_settings(100, FALSE, TRUE);

-- Second patient, so cross-patient access can be checked.
RESET ROLE;
INSERT INTO auth.users (id, aud, role, email, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
VALUES ('33333333-3333-3333-3333-333333333333', 'authenticated', 'authenticated', 'checkout-test-b@example.invalid',
        NOW(), NOW(), '{"provider": "email"}', '{"full_name": "Checkout Test B"}');

-- 1. anon cannot call the checkout function.
SELECT pg_temp.act_as('22222222-2222-2222-2222-222222222222', 'anon');
SELECT pg_temp.expect_error(
  $q$SELECT public.place_shop_order_from_lines('[]'::jsonb, '12 Test Road')$q$, 'permission denied');

-- 2. A patient cannot insert an order row directly (the old client path).
SELECT pg_temp.act_as('22222222-2222-2222-2222-222222222222', 'authenticated');
SELECT pg_temp.expect_error(
  $q$INSERT INTO public.orders (customer_id, total_amount_inr, status, shipping_address)
     VALUES ('22222222-2222-2222-2222-222222222222', 1.00, 'pending', 'probe')$q$,
  'permission denied for table orders|row-level security');

-- 3. Only patients can place a shop order.
SELECT pg_temp.act_as('00000000-0000-4000-8000-00000000ad31', 'authenticated');
SELECT pg_temp.expect_error(
  $q$SELECT public.place_shop_order_from_lines(jsonb_build_array(pg_temp.product_line('HX-ASH-KSM66', 1)), '12 Test Road')$q$,
  'Only signed-in patients');

-- 4. Empty carts and bad quantities are rejected before anything is written.
SELECT pg_temp.act_as('22222222-2222-2222-2222-222222222222', 'authenticated');
SELECT pg_temp.expect_error($q$SELECT public.place_shop_order_from_lines('[]'::jsonb, '12 Test Road')$q$, 'Cart is empty');
SELECT pg_temp.expect_error(
  $q$SELECT public.place_shop_order_from_lines(jsonb_build_array(pg_temp.product_line('HX-ASH-KSM66', 0)), '12 Test Road')$q$,
  'whole-number quantity');
SELECT pg_temp.expect_error(
  $q$SELECT public.place_shop_order_from_lines(jsonb_build_array(pg_temp.product_line('HX-ASH-KSM66', 1.5)), '12 Test Road')$q$,
  'whole-number quantity');

-- 5. A successful checkout prices from the database, ignores client prices, merges duplicate
--    lines, decrements stock and empties the saved cart.
DO $$
DECLARE
  v_order public.orders;
  v_stock_before INT;
  v_stock_after INT;
  v_lines INT;
  v_ash_qty INT;
  v_cart INT;
BEGIN
  RESET ROLE;
  SELECT stock_count INTO v_stock_before FROM public.products WHERE sku = 'HX-ASH-KSM66';

  PERFORM pg_temp.act_as('22222222-2222-2222-2222-222222222222', 'authenticated');
  SELECT * INTO v_order FROM public.place_shop_order_from_lines(
    jsonb_build_array(
      pg_temp.product_line('HX-ASH-KSM66', 1),
      pg_temp.product_line('HX-ASH-KSM66', 1),
      jsonb_set(pg_temp.product_line('HX-OMG-3T', 1), '{price_inr}', '1'::jsonb)
    ),
    '12 Test Road, Pune'
  );

  RESET ROLE;
  IF v_order.total_amount_inr <> 3097.00 THEN
    RAISE EXCEPTION 'total % should be 3097.00 (2 x 899 + 1 x 1299, server prices)', v_order.total_amount_inr;
  END IF;
  IF v_order.customer_id <> '22222222-2222-2222-2222-222222222222' THEN
    RAISE EXCEPTION 'order belongs to % instead of the signed-in patient', v_order.customer_id;
  END IF;
  SELECT count(*) INTO v_lines FROM public.order_items WHERE order_id = v_order.id;
  IF v_lines <> 2 THEN RAISE EXCEPTION 'expected 2 order lines, found %', v_lines; END IF;
  SELECT quantity INTO v_ash_qty FROM public.order_items
    WHERE order_id = v_order.id AND product_id = (SELECT id FROM public.products WHERE sku = 'HX-ASH-KSM66');
  IF v_ash_qty <> 2 THEN RAISE EXCEPTION 'duplicate lines should merge to quantity 2, got %', v_ash_qty; END IF;
  SELECT stock_count INTO v_stock_after FROM public.products WHERE sku = 'HX-ASH-KSM66';
  IF v_stock_after <> v_stock_before - 2 THEN
    RAISE EXCEPTION 'stock should fall by 2 (% -> %)', v_stock_before, v_stock_after;
  END IF;
  SELECT count(*) INTO v_cart FROM public.cart_items WHERE patient_id = '22222222-2222-2222-2222-222222222222';
  IF v_cart <> 0 THEN RAISE EXCEPTION 'saved cart should be empty after checkout, found % lines', v_cart; END IF;
END $$;

-- 6. A failed checkout rolls back the saved cart it replaced.
DO $$
DECLARE
  v_quantity INT;
BEGIN
  RESET ROLE;
  UPDATE public.products SET stock_count = 1 WHERE sku = 'HX-ASH-KSM66';
  INSERT INTO public.cart_items (patient_id, product_id, quantity)
  VALUES ('33333333-3333-3333-3333-333333333333', (SELECT id FROM public.products WHERE sku = 'HX-OMG-3T'), 1);

  PERFORM pg_temp.act_as('33333333-3333-3333-3333-333333333333', 'authenticated');
  PERFORM pg_temp.expect_error(
    $q$SELECT public.place_shop_order_from_lines(jsonb_build_array(pg_temp.product_line('HX-ASH-KSM66', 5)), '12 Test Road')$q$,
    'Insufficient stock|A product in your cart is unavailable');

  RESET ROLE;
  SELECT quantity INTO v_quantity FROM public.cart_items
    WHERE patient_id = '33333333-3333-3333-3333-333333333333'
      AND product_id = (SELECT id FROM public.products WHERE sku = 'HX-OMG-3T');
  IF v_quantity IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'a failed checkout changed the saved cart (quantity now %)', v_quantity;
  END IF;
END $$;

-- 7. Inactive products cannot be ordered. RLS hides them from patients, so the cart line is built
--    as the database owner and the server check is what must refuse it.
DO $$
DECLARE
  v_lines JSONB;
BEGIN
  RESET ROLE;
  v_lines := jsonb_build_array(pg_temp.product_line('HX-SCALE-BT', 1));

  PERFORM pg_temp.act_as('33333333-3333-3333-3333-333333333333', 'authenticated');
  PERFORM pg_temp.expect_error(
    format($q$SELECT public.place_shop_order_from_lines(%L::jsonb, '12 Test Road')$q$, v_lines),
    'no longer available|A product in your cart is unavailable');
END $$;

-- 8. Patients only see their own orders, and a checkout always books to the signed-in patient.
DO $$
DECLARE
  v_visible_b INT;
  v_visible_a_from_b INT;
BEGIN
  PERFORM pg_temp.act_as('33333333-3333-3333-3333-333333333333', 'authenticated');
  PERFORM public.place_shop_order_from_lines(
    jsonb_build_array(pg_temp.product_line('HX-ASH-KSM66', 1)), '4 Other Road, Mumbai');

  SELECT count(*) INTO v_visible_b FROM public.orders;
  SELECT count(*) INTO v_visible_a_from_b FROM public.orders
    WHERE customer_id = '22222222-2222-2222-2222-222222222222';

  RESET ROLE;
  IF v_visible_b <> 1 THEN
    RAISE EXCEPTION 'patient B should see only their own order, sees %', v_visible_b;
  END IF;
  IF v_visible_a_from_b <> 0 THEN
    RAISE EXCEPTION 'patient B can read patient A orders (% rows)', v_visible_a_from_b;
  END IF;
END $$;

SELECT 'shop checkout database checks passed' AS result;

ROLLBACK;
