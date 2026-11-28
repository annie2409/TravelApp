import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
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
import { PlaceCard } from '@/features/places/PlaceCard';
import { placesApi } from '@/lib/api/places';
import type { Place } from '@/types/place';
import { theme } from '@/theme/tokens';

export function PlacesScreen() {
  const router = useRouter();
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchPlaces = useCallback(async (q?: string) => {
    setError('');
    try {
      const res = await placesApi.list(q ? { q } : undefined);
      setPlaces(res.data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Could not load places.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchPlaces();
  }, [fetchPlaces]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setLoading(true);
      void fetchPlaces(search.trim() || undefined);
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search, fetchPlaces]);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchPlaces(search.trim() || undefined);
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
          setPlaces((prev) => [place, ...prev]);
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
