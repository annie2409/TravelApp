import { semantic } from '@/theme/tokens';

/**
 * Category pin & sequence badge solid colors — mirrored 1:1 with web `designTokens.ts`
 * so every category solid fill maintains >= 4.5:1 contrast with `#FFFFFF` text.
 */
export const CATEGORY_COLORS: Record<string, string> = {
  Attraction: semantic.category.Attraction.solid,
  Food: semantic.category.Food.solid,
  Hotel: semantic.category.Hotel.solid,
  Shopping: semantic.category.Shopping.solid,
  Transport: semantic.category.Transport.solid,
  Other: semantic.category.Other.solid,
};

export function colorForCategory(category?: string | null): string {
  if (!category) return CATEGORY_COLORS.Attraction;
  return CATEGORY_COLORS[category] ?? CATEGORY_COLORS.Other;
}
