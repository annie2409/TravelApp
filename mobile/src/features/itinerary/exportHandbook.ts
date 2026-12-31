import { Alert } from 'react-native';
import type { Trip } from '@/types/trip';
import type { ItineraryItem } from '@/types/itinerary';
import { tripHandbook } from '@/lib/tripHandbook';

export async function exportHandbook(trip: Trip, items: ItineraryItem[], setBusy: (busy: boolean) => void) {
  setBusy(true);
  try {
    const [print, sharing] = await Promise.all([import('expo-print'), import('expo-sharing')]);
    const html = tripHandbook(trip, items);
    if (await sharing.isAvailableAsync()) {
      const { uri } = await print.printToFileAsync({ html });
      await sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Trip handbook' });
    } else {
      await print.printAsync({ html });
    }
  } catch {
    Alert.alert('Couldn’t export the handbook', 'Try again or check your phone’s print and sharing settings.');
  } finally {
    setBusy(false);
  }
}
