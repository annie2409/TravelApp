// Mirrored in both clients. A category describes a place, independent of list membership.
export const placeGroups = {
  Attraction: 'Attractions',
  Food: 'Food & drink',
  Hotel: 'Stays',
  Shopping: 'Shopping',
  Other: 'Other',
} as const;

export type Group = keyof typeof placeGroups;
type Entry = { name: string; category?: string | null };

const providerTypes: Record<string, string> = {
  restaurant: 'Restaurant', fast_food: 'Restaurant', food_court: 'Restaurant',
  bakery: 'Café', cafe: 'Café', coffee_shop: 'Café', ice_cream: 'Café',
  bar: 'Bar', pub: 'Bar', nightclub: 'Bar',
  hotel: 'Hotel', motel: 'Hotel', hostel: 'Hotel', resort_hotel: 'Hotel',
  lodging: 'Hotel', guest_house: 'Hotel', apartment_hotel: 'Hotel', bed_and_breakfast: 'Hotel',
  museum: 'Museum', art_gallery: 'Museum', gallery: 'Museum',
  park: 'Park', national_park: 'Park', garden: 'Park',
  attraction: 'Attraction', tourist_attraction: 'Attraction', viewpoint: 'Attraction',
  temple: 'Attraction', zoo: 'Attraction', aquarium: 'Attraction', theme_park: 'Attraction',
  store: 'Shopping', mall: 'Shopping', shopping_mall: 'Shopping', supermarket: 'Shopping',
};

const nameRules: [string, RegExp][] = [
  ['Café', /\b(caf[eé]|coffee|bakery|patisserie|gelato|tearoom)\b|咖啡|喫茶|カフェ|카페/i],
  ['Bar', /\b(bar|pub|brewery|tavern)\b|酒吧|居酒屋/i],
  ['Restaurant', /\b(restaurant|bistro|eatery|kitchen|diner|grill|brasserie|pizzeria|pizza|sushi|ramen|steakhouse|noodles|bbq|seafood|tacos|dumplings|burger|hotpot)\b|餐廳|餐厅|小吃|食堂|鍋物|火鍋|拉麵|拉面|壽司|寿司|焼肉|ラーメン|レストラン|식당/i],
  ['Hotel', /\b(hotel|hostel|motel|resort|inn|lodge|ryokan|guesthouse|guest house|b&b|homestay|apartments|suites)\b|酒店|飯店|饭店|民宿|旅館|旅馆|旅店|住宿|ホテル|호텔/i],
  ['Museum', /\b(museum|gallery|musée)\b|博物館|博物馆|美術館|美术馆|박물관/i],
  ['Shopping', /\b(mall|shopping|outlets?|department store|market|bazaar|supermarket)\b|商場|商场|百貨|購物|夜市|市場|市场/i],
  ['Park', /\b(park|gardens?|botanic|arboretum)\b|公園|公园|花園|공원/i],
  ['Attraction', /\b(tower|cathedral|temple|shrine|castle|palace|beach|waterfalls?|zoo|aquarium|monument|memorial|opera house|observatory|disneyland|lookout|landmark|bridge|colosseum|fortress|ruins)\b|神社|寺廟|大教堂|動物園|水族館|古城|瀑布|景點/i],
];

export function inferCategory(name: string, types: readonly string[] = []): string | undefined {
  for (const type of types) {
    if (Object.hasOwn(providerTypes, type)) return providerTypes[type];
    if (type.endsWith('_restaurant')) return 'Restaurant';
  }
  return nameRules.find(([, pattern]) => pattern.test(name.normalize('NFC')))?.[0];
}

export function categoryOf(place: Entry) {
  return place.category?.trim() || inferCategory(place.name) || 'Other';
}

export function groupOf(place: Entry): Group {
  switch (categoryOf(place).toLowerCase()) {
    case 'restaurant': case 'café': case 'cafe': case 'bar': case 'food': return 'Food';
    case 'museum': case 'park': case 'attraction': return 'Attraction';
    case 'accommodation': case 'lodging': case 'hotel': return 'Hotel';
    case 'shopping': return 'Shopping';
    default: return 'Other';
  }
}

// Copy only location fields into a shared draft. Saved notes, tags and library IDs stay private.
export function savedPlaceLocation(place: SavedPlace) {
  return {
    name: place.name,
    address: place.address?.trim() || place.name,
    lat: place.lat ?? undefined,
    lng: place.lng ?? undefined,
    placeId: place.googlePlaceId || '',
  };
}

export function matchesPlace(place: Entry & { address?: string | null }, query: string) {
  return [place.name, place.address, categoryOf(place), placeGroups[groupOf(place)]]
    .some((value) => value?.toLowerCase().includes(query));
}

type SavedPlace = Entry & {
  id: string;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  googlePlaceId?: string | null;
};

export function filterSavedPlaces<T extends SavedPlace>(library: T[], ids: ReadonlySet<string> | null, search: string) {
  const query = search.trim().toLowerCase();
  return library.filter(place => (!ids || ids.has(place.id)) && (!query || matchesPlace(place, query)));
}

// Only these fields can cross from a private place into an activity draft.
export function savedActivityFields(
  place: SavedPlace,
  title = '',
  previousName?: string,
) {
  const { name, address, ...mapFields } = savedPlaceLocation(place);
  return {
    title: title.trim() && title !== previousName ? title : name,
    location: address,
    ...mapFields,
    category: groupOf(place),
  };
}

// Keep the newest addition visible, including when its group was previously last.
export function groupPlaces<T extends Entry>(places: T[], recent = false): { title: string; group: Group | null; data: T[] }[] {
  if (!places.length) return [];
  if (recent) return [{ title: 'Recent', group: null, data: places }];
  const groups = new Map<Group, T[]>();
  for (const place of places) {
    const key = groupOf(place);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(place);
  }
  return Array.from(groups, ([group, data]) => ({ title: placeGroups[group], group, data }));
}

// Include empty days of a dated trip and retain outlying activities after a date edit.
export function tripDays(start: string | null | undefined, end: string | null | undefined,
  items: { dayIndex: number }[], fallbackDays = 1) {
  const span = start && end ? (Date.parse(end.slice(0, 10)) - Date.parse(start.slice(0, 10))) / 86400000 : NaN;
  // Avoid allocating a huge list if a date was mistyped. Always show populated days.
  const count = span >= 0 && span < 366 ? span + 1 : fallbackDays;
  const days = new Set(Array.from({ length: count }, (_, i) => i));
  for (const item of items) days.add(item.dayIndex);
  return [...days].sort((a, b) => a - b);
}
