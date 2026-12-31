import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useSavedPlaces } from '@/features/places/useTripPlaces';
import { categoryOf, filterSavedPlaces } from '@/lib/placeGroups';
import { useTheme } from '@/theme/ThemeProvider';
import type { Place } from '@/types/place';

const sources = ['Saved for this trip', 'My Places'] as const;
export type PlaceSource = typeof sources[number];

type SourceProps = {
  source: PlaceSource | null;
  onSource: (source: PlaceSource) => void;
};

export function PlaceSources({ source, onSource }: SourceProps) {
  const { spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {sources.map(label => (
        <Chip key={label} label={label} selected={source === label}
          style={{ minHeight: 44, flexGrow: 1, alignItems: 'center' }}
          onPress={() => onSource(label)} />
      ))}
    </View>
  );
}

type PickerProps = SourceProps & {
  userId: string;
  tripId: string;
  onSelect: (place: Place) => void;
  onBack: () => void;
  backLabel: string;
};

export function SavedPlacePicker({ userId, tripId, source, onSource, onSelect, onBack, backLabel }: PickerProps) {
  const { colors, spacing, radii } = useTheme();
  const { library, ids, loading, error, retry } = useSavedPlaces(userId, tripId);
  const [search, setSearch] = useState('');
  const tripOnly = source === 'Saved for this trip';
  const results = filterSavedPlaces(library, tripOnly ? ids : null, search);

  return (
    <View style={{ gap: spacing.md, flexShrink: 1 }}>
      <PlaceSources source={source} onSource={onSource} />
      {loading ? (
        <Text accessibilityLiveRegion="polite">Loading saved places…</Text>
      ) : error ? (
        <View>
          <Text accessibilityRole="alert" color={colors.status.danger.fg}>{error}</Text>
          <Button label="Retry" variant="ghost" onPress={retry} />
        </View>
      ) : (
        <>
          <TextField label="Search saved places" accessibilityLabel="Search saved places"
            placeholder="Name, address or category" autoCorrect={false} returnKeyType="search"
            value={search} onChangeText={setSearch} />
          <FlatList
            key={source}
            data={results}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            keyExtractor={item => item.id}
            ListEmptyComponent={
              <Text color={colors.textSecondary} accessibilityLiveRegion="polite">
                {search.trim() ? 'No matching places.' : tripOnly ? 'No places saved for this trip yet.' : 'No places in My Places yet.'}
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => onSelect(item)}
                style={({ pressed }) => ({
                  minHeight: 44, padding: spacing.md, gap: spacing.xs, borderRadius: radii.md,
                  backgroundColor: pressed ? colors.accentSoft : colors.surface,
                })}
              >
                <Text variant="label">{item.name}</Text>
                <Text variant="caption" color={colors.textSecondary}>
                  {[categoryOf(item), item.address].filter(Boolean).join(' · ')}
                </Text>
              </Pressable>
            )}
          />
        </>
      )}
      <Button label={backLabel} variant="ghost" onPress={onBack} />
    </View>
  );
}
