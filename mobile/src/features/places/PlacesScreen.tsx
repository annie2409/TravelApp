import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { BrandMark } from '@/components/brand/BrandMark';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { AddPlaceModal } from '@/features/places/AddPlaceModal';
import { MapsImportModal } from '@/features/places/MapsImportModal';
import { PlaceCard } from '@/features/places/PlaceCard';
import { YoutubeImportModal } from '@/features/places/YoutubeImportModal';
import { useKeyboardBottomInset } from '@/hooks/useKeyboardBottomInset';
import { placeListsApi, type PlaceList } from '@/lib/api/placeLists';
import { placesApi } from '@/lib/api/places';
import type { Place } from '@/types/place';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

export function PlacesScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const keyboardInset = useKeyboardBottomInset();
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
            <Text variant="body" color={colors.accentText}>
              ← Trips
            </Text>
          </Pressable>
          <BrandMark size="sm" />
        </View>
        <Text variant="title">My Saved Places</Text>
        <Text variant="caption" color={colors.textMuted}>
          {places.length} {places.length === 1 ? 'place' : 'places'} saved
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listChips}
      >
        <Chip
          label="All"
          selected={activeListId === 'all'}
          onPress={() => void handleListChange('all')}
        />
        {lists.map((list) => (
          <Chip
            key={list.id}
            label={list.name}
            selected={activeListId === list.id}
            onPress={() => void handleListChange(list.id)}
          />
        ))}
      </ScrollView>

      <View style={styles.toolbar}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search places…"
          placeholderTextColor={colors.textMuted}
          keyboardAppearance={isDark ? 'dark' : 'light'}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.search}
        />
        <Button
          label="Maps"
          variant="secondary"
          onPress={() => setShowMapsImport(true)}
          style={styles.addBtn}
        />
        <Button
          label="YT"
          onPress={() => setShowYoutube(true)}
          variant="warm"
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
          <Text variant="caption" color={colors.status.danger.fg}>
            {error}
          </Text>
        </View>
      ) : null}

      {loading && places.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      ) : (
        <FlatList
          data={places}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[
            styles.list,
            places.length === 0 && styles.emptyList,
            keyboardInset > 0 ? { paddingBottom: keyboardInset } : null,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text variant="heading" color={colors.textSecondary}>
                No places saved yet
              </Text>
              <Text
                variant="body"
                color={colors.textMuted}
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

const createStyles = (theme: AppTheme) => ({
  header: {
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    gap: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.background,
  },
  headerTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: theme.spacing.sm,
  },
  listChips: {
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  toolbar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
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
    justifyContent: 'center' as const,
  },
  sep: {
    height: theme.spacing.md,
  },
  centered: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  empty: {
    alignItems: 'center' as const,
    gap: theme.spacing.md,
    paddingVertical: theme.spacing['4xl'],
  },
  emptyBody: {
    textAlign: 'center' as const,
    marginBottom: theme.spacing.sm,
  },
  errorBox: {
    marginHorizontal: theme.spacing['2xl'],
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.status.danger.bg,
    borderWidth: 1,
    borderColor: theme.colors.status.danger.border,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
  },
});
