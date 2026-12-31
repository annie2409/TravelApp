import { groupPlaces, matchesPlace } from '@/lib/placeGroups';
import { PlaceGroup } from './PlaceGroup';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  SectionList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { clearSharedPayloads, getSharedPayloads } from 'expo-sharing';

import { BrandMark } from '@/components/brand/BrandMark';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { AddPlaceModal } from '@/features/places/AddPlaceModal';
import { PlaceCard } from '@/features/places/PlaceCard';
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
  const [allPlaces, setAllPlaces] = useState<Place[]>([]);
  const [lists, setLists] = useState<PlaceList[]>([]);
  const [activeListId, setActiveListId] = useState('all');
  const [listPlaceIds, setListPlaceIds] = useState<Set<string> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [recent, setRecent] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [sharedText, setSharedText] = useState('');
  const refreshId = useRef(0);
  const listRequest = useRef(0);
  const list = useRef<SectionList<Place>>(null);
  const [error, setError] = useState('');

  const applyFilters = useCallback(
    (source: Place[], q: string, ids: Set<string> | null) => {
      const query = q.trim().toLowerCase();
      return source.filter((p) => {
        if (ids && !ids.has(p.id)) return false;
        if (!query) return true;
        return matchesPlace(p, query) || (p.notes ?? []).some(
          (note) => note.body.toLowerCase().includes(query)
        );
      });
    },
    []
  );

  const fetchPlaces = useCallback(async () => {
    const request = ++refreshId.current;
    setError('');
    try {
      const [placeRes, listRes] = await Promise.all([
        placesApi.list(),
        placeListsApi.list(),
      ]);
      if (request !== refreshId.current) return;
      setAllPlaces(placeRes.data);
      setLists(listRes.data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Could not load places.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void fetchPlaces();
    if (Platform.OS === 'web') return;
    const text = getSharedPayloads()
      .filter((item) => item.shareType === 'text' || item.shareType === 'url')
      .map((item) => item.value)
      .join('\n')
      .trim();
    if (text) {
      clearSharedPayloads();
      setSharedText(text);
      setShowAdd(true);
    }
  }, [fetchPlaces]));

  const places = useMemo(
    () => applyFilters(allPlaces, search, listPlaceIds),
    [allPlaces, search, listPlaceIds, applyFilters]
  );

  const sections = useMemo(() => groupPlaces(places, recent), [places, recent]);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchPlaces();
  };

  const handleListChange = async (value: string) => {
    const request = ++listRequest.current;
    setActiveListId(value);
    if (value === 'all') {
      setListPlaceIds(null);
      return;
    }
    try {
      const res = await placeListsApi.placeIds(value);
      if (request === listRequest.current) setListPlaceIds(new Set(res.data));
    } catch {
      if (request === listRequest.current) setListPlaceIds(new Set());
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
            style={styles.backButton}
          >
            <Text variant="body" color={colors.accentText}>
              ← Trips
            </Text>
          </Pressable>
          <BrandMark size="sm" />
        </View>
        <Text variant="title">My Saved Places</Text>
        <View style={styles.sortRow}>
          <Text variant="caption" color={colors.textMuted}>
            {places.length} {places.length === 1 ? 'place' : 'places'} saved
          </Text>
          <View style={styles.sortOptions}>
            {['By type', 'Recent'].map((label, index) => {
              const selected = recent === (index === 1);
              return (
                <Pressable
                  key={label}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setRecent(index === 1)}
                  style={[styles.sortOption, selected && styles.selected]}
                >
                  <Text variant="caption" color={selected ? colors.accentText : colors.textSecondary}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <ScrollView
        horizontal
        style={styles.listStrip}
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
        <SectionList
          style={styles.placeList}
          ref={list}
          sections={sections}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => section.group
            ? <PlaceGroup group={section.group} count={section.data.length} />
            : null}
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
                {search.trim() || activeListId !== 'all' ? 'No matching places' : 'No places saved yet'}
              </Text>
              <Text
                variant="body"
                color={colors.textMuted}
                style={styles.emptyBody}
              >
                {search.trim() || activeListId !== 'all' ? 'Try a different list or search.' : 'Use Add to save a map link or enter a place.'}
              </Text>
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

      {showAdd && (
        <AddPlaceModal
          key={sharedText}
          initialUrl={sharedText}
          visible
          onClose={() => { setShowAdd(false); setSharedText(''); }}
          onImported={(imported) => {
            setAllPlaces((prev) => [...imported, ...prev]);
            void fetchPlaces();
          }}
          onCreated={(place, tripId) => {
            refreshId.current++;
            listRequest.current++;
            setSearch('');
            setActiveListId('all');
            setListPlaceIds(null);
            setAllPlaces((prev) => [place, ...prev.filter((item) => item.id !== place.id)]);
            list.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false });
            if (tripId) router.push({ pathname: '/trip/[id]', params: { id: tripId, tab: 'saved' } });
          }}
        />
      )}
    </Screen>
  );
}

const createStyles = (theme: AppTheme) => ({
  header: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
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
    gap: theme.spacing.sm,
  },
  backButton: {
    minHeight: 44,
    justifyContent: 'center' as const,
  },
  sortRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  sortOptions: {
    flexDirection: 'row' as const,
    maxWidth: '100%' as const,
    borderRadius: theme.radii.md,
    padding: theme.spacing.xs,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  sortOption: {
    flexShrink: 1,
    justifyContent: 'center' as const,
    minHeight: 36,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.sm,
  },
  selected: {
    backgroundColor: theme.colors.surface,
  },
  placeList: { flex: 1 },
  listStrip: { flexGrow: 0, flexShrink: 0 },
  listChips: {
    alignItems: 'center' as const,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  toolbar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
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
    paddingHorizontal: theme.spacing.lg,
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
    marginHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.status.danger.bg,
    borderWidth: 1,
    borderColor: theme.colors.status.danger.border,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
  },
});
