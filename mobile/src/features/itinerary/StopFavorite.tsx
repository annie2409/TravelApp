import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useAuthStore } from '@/features/auth/authStore';
import { useSavedPlaces } from '@/features/places/useTripPlaces';
import { placeListsApi } from '@/lib/api/placeLists';
import { placesApi } from '@/lib/api/places';
import { useTheme } from '@/theme/ThemeProvider';
import type { ItineraryItem } from '@/types/itinerary';
import type { CreatePlacePayload, Place } from '@/types/place';
import { favoriteDraft, favoriteLookup } from './favorite';

export function useStopFavorites(tripId: string, enabled: boolean) {
  const userId = useAuthStore(s => enabled ? s.user?.id || '' : '');
  const { library, ids, setLibrary, setIds, loading, error, retry } = useSavedPlaces(userId, tripId);
  const [busy, setBusy] = useState('');
  const lookup = useMemo(() => favoriteLookup(library, userId), [library, userId]);

  async function save(id: string, draft: CreatePlacePayload, existing?: Place) {
    if (!userId || busy || loading) return;
    if (error) {
      Alert.alert('Saved places unavailable', error, [{ text: 'Cancel' }, { text: 'Retry', onPress: retry }]);
      return;
    }
    setBusy(id);
    try {
      const place = existing ?? (await placesApi.saveMapPlace(draft)).data;
      if (!existing) setLibrary(previous => [place, ...previous.filter(p => p.id !== place.id)]);
      await placeListsApi.addToTrip(userId, tripId, place.id);
      setIds(previous => new Set(previous).add(place.id));
    } catch {
      Alert.alert('Could not add to Saved', 'Check your connection and try again.');
    } finally {
      setBusy('');
    }
  }

  return userId ? { busy, loading, ids, lookup, save } : null;
}

export function StopFavorite({ item, favorites, onOpenSaved }: {
  item: ItineraryItem;
  favorites: ReturnType<typeof useStopFavorites>;
  onOpenSaved?: () => void;
}) {
  const { colors, radii } = useTheme();
  const draft = favoriteDraft(item);
  if (!favorites || !draft) return null;
  const place = favorites.lookup(draft);
  const saved = !!place && favorites.ids.has(place.id);
  const busy = favorites.busy === item.id;
  const disabled = favorites.loading || !!favorites.busy || (saved && !onOpenSaved);
  return (
    <Pressable accessibilityRole="button"
      accessibilityLabel={saved ? item.title + ' saved. Open saved places' : 'Save ' + item.title + ' privately for this trip'}
      accessibilityState={{ selected: saved, busy, disabled }}
      disabled={disabled}
      onPress={saved ? onOpenSaved : () => void favorites.save(item.id, draft, place)}
      style={({ pressed }) => ({
        width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md,
        backgroundColor: pressed ? colors.accentSoft : 'transparent',
      })}>
      {busy ? <ActivityIndicator size="small" color={colors.accentText} /> : (
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d="M12 21 3.7 12.6A5.8 5.8 0 0 1 12 4.5a5.8 5.8 0 0 1 8.3 8.1Z"
            stroke={saved ? colors.accentText : colors.textSecondary} strokeWidth={1.8}
            fill={saved ? colors.accentText : 'none'} strokeLinejoin="round" />
        </Svg>
      )}
    </Pressable>
  );
}
