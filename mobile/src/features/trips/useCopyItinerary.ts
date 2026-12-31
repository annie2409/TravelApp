import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { tripsApi } from '@/lib/api/trips';

type Source = { id: string; name: string; isMember?: boolean };

export function useCopyItinerary() {
  const router = useRouter();
  const [copying, setCopying] = useState(false);
  const pending = useRef(false);

  async function copy(id: string, shareToken?: string) {
    if (pending.current) return;
    pending.current = true;
    setCopying(true);
    try {
      const newId = await tripsApi.copy(id, shareToken);
      router.push(`/trip/${newId}`);
    } catch {
      Alert.alert('Couldn’t confirm the copy', 'Check your trips before trying again.');
    } finally {
      pending.current = false;
      setCopying(false);
    }
  }

  function confirmCopy(trip: Source, shareToken?: string) {
    if (pending.current) return;
    const budgets = !shareToken || trip.isMember ? 'Budgets are included.' : 'Budgets stay private.';
    Alert.alert(
      'Copy itinerary?',
      `You’ll own a private copy of “${trip.name}”. Every day keeps its dates, times, transport and notes. ${budgets}\n\n` +
        'Activities reset to Planned. Members, invitations, chat and comments stay with the original trip.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Create copy', onPress: () => void copy(trip.id, shareToken) },
      ]
    );
  }

  return { copying, confirmCopy };
}
