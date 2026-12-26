-- Keep calendar dates and relative trip-day positions in sync at the write boundary.
-- Existing records are not rewritten on migration; editing dates repairs legacy mismatches.
CREATE FUNCTION public.validate_itinerary_date_range() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  trip_start date;
  trip_end date;
BEGIN
  -- Serialize scheduling with changes to the parent trip's date range.
  SELECT t."startDate"::date, t."endDate"::date INTO trip_start, trip_end
    FROM public.trips t WHERE t.id = NEW."tripId" FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trip is unavailable' USING ERRCODE = '42501'; END IF;
  IF trip_start IS NOT NULL AND trip_end IS NOT NULL THEN
    -- A new/edited explicit calendar date chooses the trip day. Drag/reorder clients
    -- that send only the relative day instead receive the corresponding calendar date.
    IF NEW.date IS NOT NULL AND (
      TG_OP = 'INSERT' OR NEW.date IS DISTINCT FROM OLD.date OR NEW."tripId" IS DISTINCT FROM OLD."tripId"
    ) THEN
      NEW."dayIndex" := NEW.date::date - trip_start;
    END IF;
    IF NEW."dayIndex" < 0 OR NEW."dayIndex" > trip_end - trip_start THEN
      RAISE EXCEPTION 'Activity date must be within the trip dates (% to %)', trip_start, trip_end USING ERRCODE = '23514';
    END IF;
    NEW.date := trip_start + NEW."dayIndex";
  ELSE
    IF NEW."dayIndex" < 0 THEN
      RAISE EXCEPTION 'Activity day cannot precede the trip' USING ERRCODE = '23514';
    END IF;
    IF NEW.date IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.date IS DISTINCT FROM OLD.date) THEN
      RAISE EXCEPTION 'Set both trip dates before scheduling an activity' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER enforce_itinerary_date_range
  BEFORE INSERT OR UPDATE OF date, "dayIndex", "tripId" ON public.itinerary_items
  FOR EACH ROW EXECUTE FUNCTION public.validate_itinerary_date_range();

CREATE FUNCTION public.validate_trip_date_range() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW."startDate" IS NOT NULL AND NEW."endDate" IS NOT NULL
    AND NEW."endDate"::date < NEW."startDate"::date THEN
    RAISE EXCEPTION 'Trip end date must be on or after its start date' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' AND (
    NEW."startDate" IS DISTINCT FROM OLD."startDate" OR NEW."endDate" IS DISTINCT FROM OLD."endDate"
  ) THEN
    IF NEW."startDate" IS NOT NULL AND NEW."endDate" IS NOT NULL THEN
      IF EXISTS (
        SELECT 1 FROM public.itinerary_items i WHERE i."tripId" = NEW.id
          AND (i."dayIndex" < 0 OR i."dayIndex" > NEW."endDate"::date - NEW."startDate"::date)
      ) THEN
        RAISE EXCEPTION 'Existing activities would fall outside the new trip dates. Move them or extend the date range.' USING ERRCODE = '23514';
      END IF;
    ELSIF OLD."startDate" IS NOT NULL AND OLD."endDate" IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.itinerary_items i WHERE i."tripId" = NEW.id
    ) THEN
      RAISE EXCEPTION 'Set both trip dates to preserve scheduled activities' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER enforce_trip_date_range BEFORE INSERT OR UPDATE OF "startDate", "endDate"
  ON public.trips FOR EACH ROW EXECUTE FUNCTION public.validate_trip_date_range();

CREATE FUNCTION public.reschedule_trip_activities() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW."startDate" IS NOT NULL AND NEW."endDate" IS NOT NULL THEN
    UPDATE public.itinerary_items i SET date = NEW."startDate"::date + i."dayIndex"
      WHERE i."tripId" = NEW.id AND i.date IS DISTINCT FROM (NEW."startDate"::date + i."dayIndex")::timestamp;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER reschedule_trip_activities AFTER UPDATE OF "startDate", "endDate" ON public.trips
  FOR EACH ROW WHEN (OLD."startDate" IS DISTINCT FROM NEW."startDate" OR OLD."endDate" IS DISTINCT FROM NEW."endDate")
  EXECUTE FUNCTION public.reschedule_trip_activities();

CREATE FUNCTION public.broadcast_trip_dates() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM realtime.send(jsonb_build_object('table','trips'),'refresh','trip:' || NEW.id,true);
  RETURN NULL;
END $$;
CREATE TRIGGER broadcast_trip_dates AFTER UPDATE OF "startDate", "endDate" ON public.trips
  FOR EACH ROW WHEN (OLD."startDate" IS DISTINCT FROM NEW."startDate" OR OLD."endDate" IS DISTINCT FROM NEW."endDate")
  EXECUTE FUNCTION public.broadcast_trip_dates();
REVOKE ALL ON FUNCTION public.validate_itinerary_date_range(), public.validate_trip_date_range(),
  public.reschedule_trip_activities(), public.broadcast_trip_dates() FROM PUBLIC;
