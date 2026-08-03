-- AlterTable: Add missing columns to itinerary_items
ALTER TABLE "itinerary_items" ADD COLUMN IF NOT EXISTS "category" TEXT DEFAULT 'Attraction';
ALTER TABLE "itinerary_items" ADD COLUMN IF NOT EXISTS "budget" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "itinerary_items" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'Planned';
ALTER TABLE "itinerary_items" ADD COLUMN IF NOT EXISTS "transportMode" TEXT DEFAULT 'Walking';
