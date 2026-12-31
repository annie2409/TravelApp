import { ActivityIndicator, SectionList, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useTheme } from '@/theme/ThemeProvider';
import { groupPlaces, categoryOf } from '@/lib/placeGroups';
import { PlaceGroup } from './PlaceGroup';
import type { Place } from '@/types/place';
import { AddPlaceModal } from './AddPlaceModal';
import { useTripPlaces } from './useTripPlaces';

type Props = {
  userId: string;
  tripId: string;
  onPlan?: (place: Place) => void;
};

export function TripPlaces({ userId, tripId, onPlan }: Props) {
  const { colors, spacing } = useTheme();
  const { mapsOpen, setMapsOpen, saveImported, places, ids, importing, setImporting, loading, busy, error, retry, search, setSearch, toggle } =
    useTripPlaces(userId, tripId);

  if (loading) return <ActivityIndicator style={{ margin: spacing['2xl'] }} color={colors.accent} />;

  return (
    <View style={{ flex: 1, gap: spacing.md, padding: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <Text variant="heading">{importing ? 'My Saved Places' : 'Saved for this trip'}</Text>
        <Text variant="caption" color={colors.textSecondary}>
          {importing ? 'Choose places to consider for this trip.' : 'Private to you. Plan adds an activity to the shared itinerary after you confirm.'}
        </Text>
      </View>
      {mapsOpen && (
        <AddPlaceModal
          visible
          tripImport
          onClose={() => setMapsOpen(false)}
          onCreated={place => saveImported([place])}
          onImported={saveImported}
        />
      )}
      {!importing && (
        <Button label="Import from Google Maps" disabled={!!busy || !!error} onPress={() => setMapsOpen(true)} />
      )}
      <Button
        variant={importing ? 'primary' : 'secondary'}
        label={importing ? 'Done' : 'Import from My Saved Places'}
        disabled={!!busy}
        onPress={() => { setSearch(''); setImporting(!importing); }}
      />
      {importing && (
        <TextField label="Search your library" placeholder="Search by name, address or category" value={search} onChangeText={setSearch} />
      )}
      {error ? (
        <View style={{ gap: spacing.sm }}>
          <Text accessibilityRole="alert" color={colors.status.danger.fg}>{error}</Text>
          <Button variant="ghost" label="Retry" onPress={retry} />
        </View>
      ) : (
        <SectionList
          keyboardShouldPersistTaps="handled"
          sections={groupPlaces(places)}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => section.group
            ? <PlaceGroup group={section.group} count={section.data.length} />
            : null}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: spacing['2xl'] }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          ListEmptyComponent={
            <Text color={colors.textSecondary}>
              {importing ? (search ? 'No matching places.' : 'Save a place in your library first.') : 'No places saved for this trip yet.'}
            </Text>
          }
          renderItem={({ item }) => {
            const saved = ids.has(item.id);
            return (
              <Card style={{ padding: spacing.md, gap: spacing.md }}>
                <View style={{ gap: spacing.xs }}>
                  <Text variant="subheading">{item.name}</Text>
                  <Text variant="caption" color={colors.textSecondary} numberOfLines={2}>
                    {[categoryOf(item), item.address].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
                  {!importing && onPlan && (
                    <Button label="+ Plan" accessibilityLabel={'Plan ' + item.name} variant="soft"
                      disabled={!!busy} onPress={() => onPlan(item)} />
                  )}
                  <Button
                    label={saved ? (importing ? 'Added' : 'Remove') : 'Add'}
                    accessibilityLabel={saved ? 'Remove ' + item.name + ' from trip' : 'Add ' + item.name + ' to trip'}
                    variant={saved ? 'ghost' : 'soft'}
                    disabled={!!busy}
                    loading={busy === item.id}
                    onPress={() => void toggle(item.id)}
                  />
                </View>
              </Card>
            );
          }}
        />
      )}
    </View>
  );
}
