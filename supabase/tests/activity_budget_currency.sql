-- TRAV-6: activity budgets retain explicit currencies under trip-member policies.
BEGIN;

INSERT INTO auth.users(id, email, email_confirmed_at, raw_user_meta_data) VALUES
  ('31000000-0000-0000-0000-000000000001', 'budget-owner@example.test', now(), '{"full_name":"Trip Planner"}'),
  ('31000000-0000-0000-0000-000000000002', 'budget-outsider@example.test', now(), '{"full_name":"Non Member"}');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '31000000-0000-0000-0000-000000000001', true);
SELECT id AS owner_id FROM public.my_profile() \gset
SELECT public.create_trip('{"name":"Vietnam and Australia","destination":"Vietnam","startDate":"2026-04-01","endDate":"2026-04-05"}') AS trip_id \gset
SELECT "shareToken" AS share_token FROM public.trips WHERE id = :'trip_id' \gset
SELECT set_config('test.share_token', :'share_token', true);

INSERT INTO public.itinerary_items(id, "tripId", "createdById", title, "dayIndex", "order", budget, "budgetCurrency") VALUES
  ('budget-vnd', :'trip_id', :'owner_id', 'Lantern workshop', 0, 0, 150000, 'VND'),
  ('budget-legacy', :'trip_id', :'owner_id', 'Airport train', 0, 1, 25.5, NULL);
INSERT INTO public.itinerary_items(id, "tripId", "createdById", title, "dayIndex", "order")
VALUES ('budget-empty', :'trip_id', :'owner_id', 'Museum', 0, 2);

DO $$
DECLARE shared jsonb;
BEGIN
  UPDATE public.itinerary_items SET budget = 25.5, "budgetCurrency" = 'AUD', "budgetWriteVersion" = 1 WHERE id = 'budget-vnd';
  IF NOT EXISTS (SELECT 1 FROM public.itinerary_items WHERE id = 'budget-vnd' AND budget = 25.5 AND "budgetCurrency" = 'AUD') THEN
    RAISE EXCEPTION 'Member budget update did not round-trip';
  END IF;
  UPDATE public.itinerary_items SET budget = 80, notes = 'Bring a hat' WHERE id = 'budget-vnd';
  IF NOT EXISTS (SELECT 1 FROM public.itinerary_items WHERE id = 'budget-vnd' AND budget = 25.5 AND "budgetCurrency" = 'AUD' AND notes = 'Bring a hat' AND "budgetWriteVersion" IS NULL) THEN
    RAISE EXCEPTION 'Older-client save overwrote the protected pair or lost the note';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.itinerary_items WHERE id = 'budget-empty' AND budget IS NULL AND "budgetCurrency" IS NULL) THEN
    RAISE EXCEPTION 'Blank budget was not null';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.itinerary_items WHERE id = 'budget-legacy' AND budget = 25.5 AND "budgetCurrency" IS NULL) THEN
    RAISE EXCEPTION 'Legacy budget changed';
  END IF;
  BEGIN
    UPDATE public.itinerary_items SET "budgetCurrency" = 'BAD', "budgetWriteVersion" = 1 WHERE id = 'budget-vnd';
    RAISE EXCEPTION 'Invalid currency accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.itinerary_items SET budget = NULL, "budgetCurrency" = 'AUD', "budgetWriteVersion" = 1 WHERE id = 'budget-vnd';
    RAISE EXCEPTION 'Coded null budget accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.itinerary_items SET budget = -1, "budgetCurrency" = 'AUD', "budgetWriteVersion" = 1 WHERE id = 'budget-vnd';
    RAISE EXCEPTION 'Negative coded budget accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.itinerary_items SET budget = 1.234, "budgetCurrency" = 'AUD', "budgetWriteVersion" = 1 WHERE id = 'budget-vnd';
    RAISE EXCEPTION 'Excess precision accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  PERFORM set_config('extra_float_digits', '-15', true);
  BEGIN
    UPDATE public.itinerary_items SET budget = 100000000000000.5, "budgetCurrency" = 'JPY', "budgetWriteVersion" = 1 WHERE id = 'budget-vnd';
    RAISE EXCEPTION 'Session float formatting bypassed JPY precision';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  shared := public.get_shared_trip(current_setting('test.share_token'));
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(shared->'itineraryItems') item WHERE item ? 'budget' OR item ? 'budgetCurrency') THEN
    RAISE EXCEPTION 'Public trip exposed budget';
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub', '31000000-0000-0000-0000-000000000002', true);
SELECT * FROM public.my_profile();
DO $$
BEGIN
  UPDATE public.itinerary_items SET "budgetCurrency" = 'VND' WHERE id = 'budget-vnd';
  IF FOUND THEN RAISE EXCEPTION 'Non-member updated budget'; END IF;
  IF EXISTS (SELECT 1 FROM public.itinerary_items WHERE id = 'budget-vnd') THEN
    RAISE EXCEPTION 'Non-member read budget';
  END IF;
END $$;
ROLLBACK;
