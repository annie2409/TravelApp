import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Label';
import { LocationSearch } from '@/components/ui/LocationSearch';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  PLACE_CATEGORIES,
  WEEKDAYS,
  type Weekday,
} from '@/features/places/categories';
import { NoteList } from '@/features/places/NoteList';
import { getApiErrorMessage, placesApi } from '@/lib/api/places';
import {
  resolveMobilePlaceInput,
  type LocationResult,
} from '@/lib/locationSearch';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import type { Place, UpdatePlacePayload } from '@/types/place';
import { theme } from '@/theme/tokens';

type HourRow = { open: string; close: string };

function defaultHours(): Record<Weekday, HourRow> {
  return Object.fromEntries(
    WEEKDAYS.map((d) => [d, { open: '09:00', close: '18:00' }])
  ) as Record<Weekday, HourRow>;
}

export function PlaceDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const placeId = typeof id === 'string' ? id : id?.[0] ?? '';

  const [place, setPlace] = useState<Place | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<LocationResult | null>(
    null
  );
  const [category, setCategory] = useState('');
  const [overrideHours, setOverrideHours] = useState(false);
  const [hours, setHours] = useState<Record<Weekday, HourRow>>(defaultHours());

  const loadPlace = useCallback(async () => {
    if (!placeId) return;
    setLoading(true);
    setError('');
    try {
      const res = await placesApi.get(placeId);
      const p = res.data;
      setPlace(p);
      setName(p.name);
      setAddress(p.address ?? '');
      setSelectedLocation(null);
      setCategory(p.category ?? '');
      setOverrideHours(!!p.hoursOverride);
      if (p.openingHours && p.openingHours.length > 0) {
        const mapped = defaultHours();
        for (const h of p.openingHours) {
          mapped[h.weekday] = { open: h.open, close: h.close };
        }
        setHours(mapped);
      }
    } catch {
      setError('Failed to load place.');
    } finally {
      setLoading(false);
    }
  }, [placeId]);

  useEffect(() => {
    void loadPlace();
  }, [loadPlace]);

  const handleSave = async () => {
    if (!place) return;
    setSaving(true);
    setError('');
    try {
      let nextAddress = address.trim();
      let coordPatch: Partial<UpdatePlacePayload> = {};
      if (selectedLocation) {
        coordPatch = {
          lat: Number.isFinite(selectedLocation.lat) ? selectedLocation.lat : null,
          lng: Number.isFinite(selectedLocation.lng) ? selectedLocation.lng : null,
          googlePlaceId: selectedLocation.placeId || null,
        };
      } else if (nextAddress !== (place.address ?? '')) {
        if (!nextAddress) {
          coordPatch = { lat: null, lng: null, googlePlaceId: null };
        } else {
          const resolved = await resolveMobilePlaceInput(nextAddress).catch(
            () => null
          );
          if (resolved) {
            if (isGoogleMapsUrlInput(nextAddress)) {
              nextAddress = resolved.address || resolved.name;
            }
            coordPatch = {
              lat: resolved.lat ?? null,
              lng: resolved.lng ?? null,
              googlePlaceId: resolved.placeId || null,
            };
          } else {
            coordPatch = { lat: null, lng: null, googlePlaceId: null };
          }
        }
      }

      const payload: UpdatePlacePayload = {
        name: name.trim(),
        address: nextAddress || null,
        ...coordPatch,
        category: category || null,
      };
      if (overrideHours) {
        payload.openingHours = WEEKDAYS.map((d) => ({
          weekday: d,
          open: hours[d].open,
          close: hours[d].close,
        }));
      }
      const res = await placesApi.update(place.id, payload);
      setPlace(res.data);
    } catch (e: unknown) {
      setError(getApiErrorMessage(e, 'Failed to save.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    if (!place) return;
    Alert.alert(
      'Delete place',
      `Delete "${place.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void handleDelete();
          },
        },
      ]
    );
  };

  const handleDelete = async () => {
    if (!place) return;
    setDeleting(true);
    try {
      await placesApi.delete(place.id);
      router.replace('/places');
    } catch {
      setError('Failed to delete place.');
      setDeleting(false);
    }
  };

  const setHourField = (
    day: Weekday,
    field: 'open' | 'close',
    value: string
  ) => {
    setHours((prev) => ({
      ...prev,
      [day]: { ...prev[day], [field]: value },
    }));
  };

  if (loading) {
    return (
      <Screen>
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.accent} size="large" />
        </View>
      </Screen>
    );
  }

  if (error && !place) {
    return (
      <Screen>
        <View style={styles.centered}>
          <Text variant="body" color="#9c3e2e">
            {error}
          </Text>
          <Button
            label="Back to places"
            variant="ghost"
            onPress={() => router.replace('/places')}
          />
        </View>
      </Screen>
    );
  }

  if (!place) return null;

  return (
    <Screen inset={false}>
      <View style={styles.nav}>
        <Pressable
          onPress={() => router.replace('/places')}
          accessibilityRole="button"
          accessibilityLabel="Back to places"
        >
          <Text variant="body" color={theme.colors.sand[300]}>
            ← Places
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="title" numberOfLines={2}>
          {place.name}
        </Text>

        {error ? (
          <View style={styles.errorBox}>
            <Text variant="caption" color="#9c3e2e">
              {error}
            </Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text variant="label" color={theme.colors.textSecondary}>
            Details
          </Text>
          <TextField label="Name *" value={name} onChangeText={setName} />
          <LocationSearch
            label="Address"
            value={address}
            onChangeText={(value) => {
              setAddress(value);
              setSelectedLocation(null);
            }}
            onSelect={(loc) => {
              setSelectedLocation(loc);
              setAddress(loc.address || loc.name);
            }}
          />
          <View>
            <Label>Category</Label>
            <View style={styles.categoryWrap}>
              {PLACE_CATEGORIES.map((c) => (
                <Pressable
                  key={c}
                  onPress={() =>
                    setCategory((prev) => (prev === c ? '' : c))
                  }
                  style={[
                    styles.categoryChip,
                    category === c && styles.categoryChipActive,
                  ]}
                >
                  <Text
                    variant="caption"
                    color={
                      category === c
                        ? theme.colors.accentSoftFg
                        : theme.colors.textSecondary
                    }
                  >
                    {c}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.switchRow}>
            <Text variant="body" color={theme.colors.textSecondary}>
              Override opening hours
            </Text>
            <Switch
              value={overrideHours}
              onValueChange={setOverrideHours}
              trackColor={{
                false: theme.colors.border,
                true: theme.colors.sand[300],
              }}
              thumbColor={theme.colors.surface}
            />
          </View>
          {overrideHours
            ? WEEKDAYS.map((day) => (
                <View key={day} style={styles.hourRow}>
                  <Text
                    variant="caption"
                    color={theme.colors.textSecondary}
                    style={styles.dayLabel}
                  >
                    {day}
                  </Text>
                  <TextInput
                    value={hours[day].open}
                    onChangeText={(v) => setHourField(day, 'open', v)}
                    placeholder="09:00"
                    placeholderTextColor={theme.colors.textMuted}
                    style={styles.timeInput}
                    autoCapitalize="none"
                  />
                  <TextInput
                    value={hours[day].close}
                    onChangeText={(v) => setHourField(day, 'close', v)}
                    placeholder="18:00"
                    placeholderTextColor={theme.colors.textMuted}
                    style={styles.timeInput}
                    autoCapitalize="none"
                  />
                </View>
              ))
            : null}
        </View>

        <View style={styles.section}>
          <NoteList placeId={place.id} />
        </View>

        <View style={styles.actions}>
          <Button
            label={deleting ? 'Deleting…' : 'Delete Place'}
            variant="danger"
            loading={deleting}
            onPress={confirmDelete}
          />
          <Button
            label={saving ? 'Saving…' : 'Save'}
            loading={saving}
            disabled={!name.trim()}
            onPress={() => {
              void handleSave();
            }}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: {
    paddingHorizontal: theme.spacing['2xl'],
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  content: {
    padding: theme.spacing['2xl'],
    paddingBottom: theme.spacing['4xl'],
    gap: theme.spacing['2xl'],
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.lg,
  },
  section: {
    gap: theme.spacing.md,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  categoryChip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  categoryChipActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentPrimary,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hourRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  dayLabel: {
    width: 36,
    textTransform: 'capitalize',
  },
  timeInput: {
    ...theme.typography.caption,
    flex: 1,
    minHeight: 40,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    color: theme.colors.textPrimary,
  },
  actions: {
    gap: theme.spacing.md,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  errorBox: {
    backgroundColor: '#fdf2f0',
    borderWidth: 1,
    borderColor: '#f2c3b9',
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
  },
});
