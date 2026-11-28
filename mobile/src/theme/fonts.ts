import { useFonts } from 'expo-font';

import { fontFamilies } from '@/theme/tokens';

const fontMap = {
  [fontFamilies.displayMedium]: require('../../assets/fonts/ClashDisplay-Medium.ttf'),
  [fontFamilies.displaySemibold]: require('../../assets/fonts/ClashDisplay-Semibold.ttf'),
  [fontFamilies.displayBold]: require('../../assets/fonts/ClashDisplay-Bold.ttf'),
  [fontFamilies.body]: require('../../assets/fonts/Satoshi-Regular.ttf'),
  [fontFamilies.bodyMedium]: require('../../assets/fonts/Satoshi-Medium.ttf'),
  [fontFamilies.bodyBold]: require('../../assets/fonts/Satoshi-Bold.ttf'),
} as const;

/** Load Clash Display + Satoshi — same Fontshare families as the web app. */
export function useAppFonts() {
  return useFonts(fontMap);
}
