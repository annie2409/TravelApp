/** Category pin colors — mirrored from web `MapComponent` CATEGORY_COLORS. */
export const CATEGORY_COLORS: Record<string, string> = {
  Attraction: '#9d77f3',
  Food: '#f38e4a',
  Hotel: '#4a8df3',
  Shopping: '#f36fa9',
  Transport: '#2cbda1',
  Other: '#6b7280',
};

export function colorForCategory(category?: string | null): string {
  if (!category) return CATEGORY_COLORS.Attraction;
  return CATEGORY_COLORS[category] ?? CATEGORY_COLORS.Other;
}
