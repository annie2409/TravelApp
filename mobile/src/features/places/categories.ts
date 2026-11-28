export const PLACE_CATEGORIES = [
  'Restaurant',
  'Hotel',
  'Attraction',
  'Café',
  'Bar',
  'Museum',
  'Park',
  'Shopping',
  'Other',
] as const;

export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

export const WEEKDAYS = [
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
] as const;

export type Weekday = (typeof WEEKDAYS)[number];
