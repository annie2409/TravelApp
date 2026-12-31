-- Members use the existing trips_update policy. Only this additional column is writable.
ALTER TABLE public.trips
  ADD COLUMN "defaultTransportMode" text NOT NULL DEFAULT 'Driving'
  CHECK ("defaultTransportMode" IN ('Walking', 'Public Transport', 'Driving', 'Taxi / Ride Share', 'Cycling'));
GRANT UPDATE ("defaultTransportMode") ON public.trips TO authenticated;

-- NULL inherits the trip mode. Previously saved modes, including walks, stay explicit.
ALTER TABLE public.itinerary_items ALTER COLUMN "transportMode" DROP DEFAULT;

-- Reuse the private, payload-free trip refresh used for date changes.
CREATE TRIGGER broadcast_trip_transport_mode AFTER UPDATE OF "defaultTransportMode" ON public.trips
  FOR EACH ROW WHEN (OLD."defaultTransportMode" IS DISTINCT FROM NEW."defaultTransportMode")
  EXECUTE FUNCTION public.broadcast_trip_dates();
