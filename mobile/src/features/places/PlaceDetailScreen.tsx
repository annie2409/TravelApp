import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Switch,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  KeyboardAwareScrollView,
} from '@/components/keyboard';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui/Button';
import { DateTimeField } from '@/components/ui/DateTimeField';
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
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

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
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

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
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      </Screen>
    );
  }

  if (error && !place) {
    return (
      <Screen>
        <View style={styles.centered}>
          <Text variant="body" color={colors.status.danger.fg}>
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
          style={styles.backButton}
        >
          <Text variant="body" color={colors.accentText}>
            ← Places
          </Text>
        </Pressable>
      </View>

      <KeyboardAwareScrollView contentContainerStyle={styles.content}>
        <Text variant="title" numberOfLines={2}>
          {place.name}
        </Text>

        {error ? (
          <View style={styles.errorBox}>
            <Text variant="caption" color={colors.status.danger.fg}>
              {error}
            </Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text variant="label" color={colors.textSecondary}>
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
                      category === c ? colors.accentSoftFg : colors.textSecondary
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
            <Text variant="body" style={styles.switchLabel} color={colors.textSecondary}>
              Override opening hours
            </Text>
            <Switch
              value={overrideHours}
              onValueChange={setOverrideHours}
              trackColor={{
                false: colors.borderSubtle,
                true: colors.accentPrimary,
              }}
              thumbColor={colors.surface}
            />
          </View>
          {overrideHours
            ? WEEKDAYS.map((day) => (
                <View key={day} style={styles.hourRow}>
                  <Text
                    variant="caption"
                    color={colors.textSecondary}
                    style={styles.dayLabel}
                  >
                    {day}
                  </Text>
                  <DateTimeField
                    mode="time"
                    compact
                    clearable={false}
                    value={hours[day].open}
                    defaultHour={9}
                    placeholder="09:00"
                    accessibilityLabel={`${day} opening time`}
                    onChange={(v) => setHourField(day, 'open', v)}
                  />
                  <DateTimeField
                    mode="time"
                    compact
                    clearable={false}
                    value={hours[day].close}
                    defaultHour={18}
                    placeholder="18:00"
                    accessibilityLabel={`${day} closing time`}
                    onChange={(v) => setHourField(day, 'close', v)}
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
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) => ({
  nav: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  backButton: {
    minHeight: 44,
    justifyContent: 'center' as const,
  },
  content: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing['4xl'],
    gap: theme.spacing['2xl'],
  },
  centered: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.lg,
  },
  section: {
    gap: theme.spacing.md,
  },
  categoryWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  categoryChip: {
    minHeight: 40,
    justifyContent: 'center' as const,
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
  switchLabel: { flex: 1 },
  switchRow: {
    gap: theme.spacing.md,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  hourRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  dayLabel: {
    width: 36,
    textTransform: 'capitalize' as const,
  },
  timeInput: {
    ...theme.typography.caption,
    flex: 1,
    minHeight: 40,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.inputBg,
    color: theme.colors.textPrimary,
  },
  actions: {
    gap: theme.spacing.md,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
  },
  errorBox: {
    backgroundColor: theme.colors.status.danger.bg,
    borderWidth: 1,
    borderColor: theme.colors.status.danger.border,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
  },
});
