import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { BrandMark } from '@/components/brand/BrandMark';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { AddPlaceModal } from '@/features/places/AddPlaceModal';
import { MapsImportModal } from '@/features/places/MapsImportModal';
import { PlaceCard } from '@/features/places/PlaceCard';
import { YoutubeImportModal } from '@/features/places/YoutubeImportModal';
import { placeListsApi, type PlaceList } from '@/lib/api/placeLists';
import { placesApi } from '@/lib/api/places';
import type { Place } from '@/types/place';
import { theme } from '@/theme/tokens';

export function PlacesScreen() {
  const router = useRouter();
  const [places, setPlaces] = useState<Place[]>([]);
  const [allPlaces, setAllPlaces] = useState<Place[]>([]);
  const [lists, setLists] = useState<PlaceList[]>([]);
  const [activeListId, setActiveListId] = useState('all');
  const [listPlaceIds, setListPlaceIds] = useState<Set<string> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showYoutube, setShowYoutube] = useState(false);
  const [showMapsImport, setShowMapsImport] = useState(false);
  const [error, setError] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyFilters = useCallback(
    (source: Place[], q: string, ids: Set<string> | null) => {
      const query = q.trim().toLowerCase();
      return source.filter((p) => {
        if (ids && !ids.has(p.id)) return false;
        if (!query) return true;
        return [p.name, p.address, ...(p.notes ?? []).map((n) => n.body)].some(
          (v) => v?.toLowerCase().includes(query)
        );
      });
    },
    []
  );

  const fetchPlaces = useCallback(async () => {
    setError('');
    try {
      const [placeRes, listRes] = await Promise.all([
        placesApi.list(),
        placeListsApi.list(),
      ]);
      setAllPlaces(placeRes.data);
      setLists(listRes.data);
      setPlaces(applyFilters(placeRes.data, search, listPlaceIds));
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Could not load places.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [applyFilters, listPlaceIds, search]);

  useEffect(() => {
    void fetchPlaces();
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPlaces(applyFilters(allPlaces, search, listPlaceIds));
    }, 200);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search, listPlaceIds, allPlaces, applyFilters]);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchPlaces();
  };

  const handleListChange = async (value: string) => {
    setActiveListId(value);
    if (value === 'all') {
      setListPlaceIds(null);
      return;
    }
    try {
      const res = await placeListsApi.placeIds(value);
      setListPlaceIds(new Set(res.data));
    } catch {
      setListPlaceIds(new Set());
    }
  };

  return (
    <Screen inset={false}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable
            onPress={() => router.replace('/dashboard')}
            accessibilityRole="button"
            accessibilityLabel="Back to dashboard"
            hitSlop={8}
          >
            <Text variant="body" color={theme.colors.sand[300]}>
              ← Trips
            </Text>
          </Pressable>
          <BrandMark size="sm" />
        </View>
        <Text variant="title">My Saved Places</Text>
        <Text variant="caption" color={theme.colors.textMuted}>
          {places.length} {places.length === 1 ? 'place' : 'places'} saved
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listChips}
      >
        <Pressable
          onPress={() => void handleListChange('all')}
          style={[
            styles.chip,
            activeListId === 'all' && styles.chipActive,
          ]}
        >
          <Text
            variant="caption"
            color={
              activeListId === 'all'
                ? theme.colors.textPrimary
                : theme.colors.textMuted
            }
          >
            All
          </Text>
        </Pressable>
        {lists.map((list) => (
          <Pressable
            key={list.id}
            onPress={() => void handleListChange(list.id)}
            style={[
              styles.chip,
              activeListId === list.id && styles.chipActive,
            ]}
          >
            <Text
              variant="caption"
              color={
                activeListId === list.id
                  ? theme.colors.textPrimary
                  : theme.colors.textMuted
              }
            >
              {list.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.toolbar}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search places…"
          placeholderTextColor={theme.colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.search}
        />
        <Button
          label="Maps"
          variant="ghost"
          onPress={() => setShowMapsImport(true)}
          style={styles.addBtn}
        />
        <Button
          label="YT"
          onPress={() => setShowYoutube(true)}
          variant="ghost"
          style={styles.addBtn}
        />
        <Button
          label="Add"
          onPress={() => setShowAdd(true)}
          style={styles.addBtn}
        />
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text variant="caption" color="#9c3e2e">
            {error}
          </Text>
        </View>
      ) : null}

      {loading && places.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.accent} size="large" />
        </View>
      ) : (
        <FlatList
          data={places}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.list,
            places.length === 0 && styles.emptyList,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.accent}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text variant="heading" color={theme.colors.textSecondary}>
                No places saved yet
              </Text>
              <Text
                variant="body"
                color={theme.colors.textMuted}
                style={styles.emptyBody}
              >
                Save restaurants, hotels, attractions and more to build your
                personal place library.
              </Text>
              <Button label="Add place" onPress={() => setShowAdd(true)} />
            </View>
          }
          renderItem={({ item }) => (
            <PlaceCard
              place={item}
              onPress={() => router.push(`/places/${item.id}`)}
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
        />
      )}

      <AddPlaceModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        onCreated={(place) => {
          setAllPlaces((prev) => [place, ...prev]);
        }}
      />
      <YoutubeImportModal
        visible={showYoutube}
        onClose={() => setShowYoutube(false)}
        onImported={(imported) => {
          setAllPlaces((prev) => [...imported, ...prev]);
          void fetchPlaces();
        }}
      />

      <MapsImportModal
        visible={showMapsImport}
        onClose={() => setShowMapsImport(false)}
        onImported={(imported) => {
          setAllPlaces((prev) => [...imported, ...prev]);
          void fetchPlaces();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    gap: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  listChips: {
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  chip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginRight: theme.spacing.sm,
  },
  chipActive: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.surface,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing['2xl'],
    paddingVertical: theme.spacing.md,
  },
  search: {
    ...theme.typography.bodySmall,
    flex: 1,
    minHeight: 44,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    color: theme.colors.textPrimary,
  },
  addBtn: {
    paddingHorizontal: theme.spacing.lg,
  },
  list: {
    paddingHorizontal: theme.spacing['2xl'],
    paddingBottom: theme.spacing['4xl'],
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  sep: {
    height: theme.spacing.md,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing['4xl'],
  },
  emptyBody: {
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  errorBox: {
    marginHorizontal: theme.spacing['2xl'],
    marginBottom: theme.spacing.sm,
    backgroundColor: '#fdf2f0',
    borderWidth: 1,
    borderColor: '#f2c3b9',
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
  },
});
