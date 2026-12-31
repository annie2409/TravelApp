import { inferCategory } from '@/lib/placeGroups';
import { MapsImportReview } from './MapsImportReview';
import type { MapsImportCandidate } from '@/lib/mapsImport';
import { YoutubeImportForm } from './YoutubeImportForm';
import { fetchMapsListImport } from '@/lib/api/mapsImport';
import { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  KeyboardAwareScrollView,
  KeyboardAwareTextInput,
} from '@/components/keyboard';
import { Chip } from '@/components/ui/Chip';
import { placeListsApi } from '@/lib/api/placeLists';
import { tripsApi } from '@/lib/api/trips';
import type { Trip } from '@/types/trip';
import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Label';
import { LocationSearch } from '@/components/ui/LocationSearch';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { PLACE_CATEGORIES } from '@/features/places/categories';
import { getApiErrorMessage, placesApi } from '@/lib/api/places';
import {
  resolveMobilePlaceInput,
  type LocationResult,
} from '@/lib/locationSearch';
import { myMapsUrl, previewMapLink, type MapPreview } from '@/lib/mapImport';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import type { Place } from '@/types/place';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

const sources = { url: 'Google Maps', youtube: 'YouTube', manual: 'Manual' };
type Tab = keyof typeof sources;

type AddPlaceModalProps = {
  visible: boolean;
  onClose: () => void;
  tripImport?: boolean;
  initialUrl?: string;
  onImported: (places: Place[]) => void | Promise<void>;
  onCreated: (place: Place, tripId?: string) => void | Promise<void>;
};

export function AddPlaceModal({
  visible,
  initialUrl = '',
  tripImport = false,
  onImported,
  onClose,
  onCreated,
}: AddPlaceModalProps) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('url');

  const [url, setUrl] = useState(initialUrl);
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [tripId, setTripId] = useState('');
  const [tripError, setTripError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [savedPlace, setSavedPlace] = useState<Place | null>(null);

  useEffect(() => {
    if (tripImport) return;
    let active = true;
    tripsApi.list()
      .then(({ data }) => { if (active) setTrips(data); })
      .catch(() => { if (active) setTripError(true); });
    return () => { active = false; };
  }, [attempt, tripImport]);
  const [hintName, setHintName] = useState('');
  const [resolvedPreviewAddress, setResolvedPreviewAddress] = useState('');
  const [lookingUp, setLookingUp] = useState(isGoogleMapsUrlInput(initialUrl));
  const [urlError, setUrlError] = useState('');
  const [loading, setLoading] = useState(false);
  const collectionUrl = myMapsUrl(url);
  const [review, setReview] = useState<{
    candidates: MapsImportCandidate[];
    warnings: string[];
  } | null>(null);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<LocationResult | null>(
    null
  );
  const [choosingCategory, setChoosingCategory] = useState(false);
  const [linkCategory, setLinkCategory] = useState('');
  const [linkTypes, setLinkTypes] = useState<string[]>();
  const suggested = inferCategory(hintName, linkTypes);
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [manualError, setManualError] = useState('');

  const preview = useRef<{ input: string; request: Promise<MapPreview | null> } | null>(null);

  useEffect(() => {
    const input = url.trim();
    if (!input || collectionUrl) return;
    const controller = new AbortController();
    const request = previewMapLink(input, resolveMobilePlaceInput, controller.signal).catch(() => null);
    preview.current = { input, request };
    void request.then((resolved) => {
      if (controller.signal.aborted) return;
      setLookingUp(false);
      if (!resolved) return;
      setLinkTypes(resolved.types);
      setHintName((prev) => prev.trim() ? prev : resolved.name);
      setResolvedPreviewAddress(resolved.address || resolved.name);
    });
    return () => {
      controller.abort();
      preview.current = null;
    };
  }, [url, collectionUrl]);

  function changeUrl(value: string) {
    setLookingUp(isGoogleMapsUrlInput(value));
    setHintName('');
    setLinkCategory('');
    setLinkTypes(undefined);
    setUrlError('');
    setResolvedPreviewAddress('');
    setUrl(value);
  }

  const handleClose = () => {
    if (loading) return;
    if (savedPlace && !tripImport) onCreated(savedPlace);
    onClose();
  };

  const handleUrlSubmit = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setUrlError('');
    try {
      if (collectionUrl) {
        const data = await fetchMapsListImport(collectionUrl);
        if (!Array.isArray(data.candidates) || !data.candidates.length) {
          throw new Error('No places found. Check that the map is public.');
        }
        setReview({ candidates: data.candidates, warnings: data.warnings ?? [] });
        return;
      }
      const hint: Record<string, unknown> = {};
      if (linkCategory) hint.category = linkCategory;
      if (hintName.trim()) hint.name = hintName.trim();
      const place = savedPlace ?? (await placesApi.importUrl({
        url: url.trim(),
        preview: preview.current?.input === url.trim() ? preview.current.request : undefined,
        hint: Object.keys(hint).length ? hint : undefined,
      })).data;
      if (tripImport) {
        try {
          await onCreated(place);
        } catch {
          setSavedPlace(place);
          setUrlError('Saved in My Saved Places. Retry to add it to this trip.');
          return;
        }
        onClose();
        return;
      }
      if (tripId) {
        try {
          await placeListsApi.addToTrip(place.userId, tripId, place.id);
        } catch {
          setSavedPlace(place);
          setUrlError('Saved in My Saved Places. Could not add it to this trip. Retry or choose another trip.');
          return;
        }
      }
      onCreated(place, tripId);
      onClose();
    } catch (err: unknown) {
      setUrlError(getApiErrorMessage(err, 'Could not import this place.'));
    } finally {
      setLoading(false);
    }
  };

  const handleManualSubmit = async () => {
    setLoading(true);
    setManualError('');
    try {
      let finalName = name.trim();
      let finalAddress = address.trim();
      let finalLat =
        selectedPlace && Number.isFinite(selectedPlace.lat)
          ? selectedPlace.lat
          : undefined;
      let finalLng =
        selectedPlace && Number.isFinite(selectedPlace.lng)
          ? selectedPlace.lng
          : undefined;
      let types = selectedPlace?.types;
      let finalGooglePlaceId = selectedPlace?.placeId || undefined;

      const lookupInput = finalAddress || finalName;
      if (
        lookupInput &&
        (finalLat == null ||
          finalLng == null ||
          isGoogleMapsUrlInput(finalAddress))
      ) {
        const resolved = await resolveMobilePlaceInput(lookupInput).catch(
          () => null
        );
        if (resolved) {
          types = resolved.types;
          if (!finalName && resolved.name) finalName = resolved.name;
          if (isGoogleMapsUrlInput(finalAddress)) {
            finalAddress = resolved.address || resolved.name;
          }
          if (resolved.lat != null && resolved.lng != null) {
            finalLat = resolved.lat;
            finalLng = resolved.lng;
          }
          if (!finalGooglePlaceId && resolved.placeId) {
            finalGooglePlaceId = resolved.placeId;
          }
        }
      }

      if (!finalName) {
        setManualError('Name is required.');
        setLoading(false);
        return;
      }

      const tagList = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await placesApi.create({
        name: finalName,
        address: finalAddress || undefined,
        lat: finalLat,
        lng: finalLng,
        googlePlaceId: finalGooglePlaceId,
        category: category || inferCategory(finalName, types),
        tags: tagList.length ? tagList : undefined,
      });
      onCreated(res.data);
      onClose();
    } catch (err: unknown) {
      setManualError(
        getApiErrorMessage(err, 'Something went wrong. Please try again.')
      );
    } finally {
      setLoading(false);
    }
  };

  const saveLabel = (tripImport || tripId)
    ? (savedPlace ? 'Retry adding to trip' : 'Save to trip')
    : 'Save place';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View
        style={[
          styles.sheet,
          Platform.OS === 'android' && insets.top > 0
            ? { paddingTop: insets.top }
            : null,
        ]}
      >
        <View style={styles.sheetHeader}>
          <Text variant="heading" style={styles.title}>{tripImport ? 'Import from Google Maps' : 'Add a Place'}</Text>
          <Pressable onPress={handleClose} accessibilityRole="button" style={styles.closeButton}>
            <Text variant="body" color={colors.accentText}>
              Close
            </Text>
          </Pressable>
        </View>

        {tripImport ? (
          <Text variant="bodySmall" style={styles.destination} color={colors.textSecondary}>
            Save privately to this trip and My Saved Places.
          </Text>
        ) : <View style={styles.tabs}>
          {(Object.keys(sources) as Tab[]).map((t) => (
            <Pressable
              key={t}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t }}
              disabled={loading || !!savedPlace}
              onPress={() => setTab(t)}
              style={[styles.tab, tab === t && styles.tabActive]}
            >
              <Text
                style={{ textAlign: 'center' }}
                variant="button"
                color={tab === t ? colors.accentPrimaryFg : colors.textSecondary}
              >
                {sources[t]}
              </Text>
            </Pressable>
          ))}
        </View>}

        <KeyboardAwareScrollView key={tab} contentContainerStyle={styles.form}>
          {tab === 'youtube' ? (
            <YoutubeImportForm
              loading={loading}
              setLoading={setLoading}
              onClose={onClose}
              onImported={onImported}
            />
          ) : tab === 'url' && review ? (
            <MapsImportReview
              {...review}
              tripImport={tripImport}
              loading={loading}
              setLoading={setLoading}
              onBack={() => setReview(null)}
              onClose={onClose}
              onImported={onImported}
            />
          ) : tab === 'url' ? (
            <View style={styles.fields}>
              {urlError ? (
                <View style={styles.errorBox}>
                  <Text variant="caption" color={colors.status.danger.fg}>
                    {urlError}
                  </Text>
                </View>
              ) : null}
              <View>
                <Label>Place or public My Maps URL *</Label>
                <KeyboardAwareTextInput
                  value={url}
                  onChangeText={changeUrl}
                  editable={!loading && !savedPlace}
                  placeholder="Paste a Google Maps or Apple Maps link"
                  placeholderTextColor={colors.textMuted}
                  keyboardAppearance={isDark ? 'dark' : 'light'}
                  multiline
                  numberOfLines={3}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, styles.multiline]}
                />
                {!collectionUrl && lookingUp ? (
                  <Text variant="caption" color={colors.textMuted} style={styles.preview}>
                    Looking up place…
                  </Text>
                ) : resolvedPreviewAddress ? (
                  <Text
                    variant="caption"
                    color={colors.textMuted}
                    style={styles.preview}
                  >
                    Resolved: {resolvedPreviewAddress}
                  </Text>
                ) : null}
              </View>
              {!collectionUrl && (
                <>
                  <TextField
                    label="Place name (optional)"
                    placeholder="Auto-filled from link when available"
                    value={hintName}
                    editable={!loading && !savedPlace}
                    onChangeText={setHintName}
                  />
                  <View style={{ gap: 6 }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: choosingCategory }}
                      disabled={loading || !!savedPlace}
                      onPress={() => setChoosingCategory(!choosingCategory)}
                      style={styles.categoryButton}
                    >
                      <Text variant="bodySmall" color={colors.textSecondary}>Category</Text>
                      <Text variant="button" style={styles.categoryLabel} color={colors.accentText}>
                        {linkCategory || (suggested ? 'Auto · ' + suggested : 'Auto')} {choosingCategory ? '⌃' : '⌄'}
                      </Text>
                    </Pressable>
                    {choosingCategory && (
                      <View style={styles.categoryWrap}>
                        {['', ...PLACE_CATEGORIES].map((value) => (
                          <Chip key={value} label={value || 'Auto'} selected={linkCategory === value}
                            onPress={() => { setLinkCategory(value); setChoosingCategory(false); }} />
                        ))}
                      </View>
                    )}
                  </View>
                  {!tripImport && <View style={{ gap: 8 }}>
                    <Label>Save to</Label>
                    <View style={styles.categoryWrap} pointerEvents={loading ? 'none' : 'auto'}>
                      <Chip label="My Saved Places" selected={!tripId} onPress={() => setTripId('')} />
                      {trips?.map((trip) => (
                        <Chip
                          key={trip.id}
                          label={trip.name}
                          selected={trip.id === tripId}
                          onPress={() => setTripId(trip.id)}
                        />
                      ))}
                    </View>
                    {tripError ? (
                      <Button label="Retry loading trips" variant="ghost" onPress={() => {
                        setTripError(false);
                        setAttempt((value) => value + 1);
                      }} />
                    ) : !trips ? (
                      <Text variant="caption" color={colors.textMuted}>Loading trips…</Text>
                    ) : tripId ? (
                      <Text variant="caption" color={colors.textSecondary}>Also saved in My Saved Places.</Text>
                    ) : null}
                  </View>}
                </>
              )}
              <Button
                label={collectionUrl ? 'Fetch places' : saveLabel}
                loading={loading}
                disabled={!url.trim()}
                onPress={() => {
                  void handleUrlSubmit();
                }}
              />
            </View>
          ) : (
            <View style={styles.fields}>
              {manualError ? (
                <View style={styles.errorBox}>
                  <Text variant="caption" color={colors.status.danger.fg}>
                    {manualError}
                  </Text>
                </View>
              ) : null}
              <TextField
                label="Name *"
                value={name}
                onChangeText={setName}
                placeholder="Place name"
              />
              <LocationSearch
                label="Address"
                value={address}
                onChangeText={(value) => {
                  setAddress(value);
                  setSelectedPlace(null);
                }}
                onSelect={(place) => {
                  setSelectedPlace(place);
                  setAddress(place.address || place.name);
                  setName((prev) => (prev.trim() ? prev : place.name));
                }}
                placeholder="Search for an address or paste a Google Maps link"
              />
              <View>
                <Label>{category ? 'Category' : 'Category · Auto'}</Label>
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
                            ? colors.accentSoftFg
                            : colors.textSecondary
                        }
                      >
                        {c}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <TextField
                label="Tags"
                value={tags}
                onChangeText={setTags}
                placeholder="michelin, romantic, outdoor"
                autoCapitalize="none"
              />
              <Button
                label={loading ? 'Saving…' : 'Add Place'}
                loading={loading}
                disabled={!name.trim() && !isGoogleMapsUrlInput(address)}
                onPress={() => {
                  void handleManualSubmit();
                }}
              />
            </View>
          )}
        </KeyboardAwareScrollView>
      </View>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) => ({
  sheet: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  sheetHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  title: { flex: 1 },
  destination: { paddingHorizontal: theme.spacing.lg },
  closeButton: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center' as const,
    alignItems: 'flex-end' as const,
  },
  tabs: {
    flexDirection: 'row' as const,
    marginHorizontal: theme.spacing.lg,
    padding: 4,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    gap: theme.spacing.xs,
  },
  tab: {
    minHeight: 44,
    flexGrow: 1,
    flexShrink: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    paddingVertical: 10,
    borderRadius: theme.radii.sm,
  },
  tabActive: {
    backgroundColor: theme.colors.accentPrimary,
  },
  form: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing['4xl'],
  },
  fields: {
    gap: theme.spacing.lg,
  },
  input: {
    ...theme.typography.bodySmall,
    width: '100%' as const,
    minHeight: 44,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.inputBg,
    color: theme.colors.textPrimary,
  },
  multiline: {
    minHeight: 88,
    textAlignVertical: 'top' as const,
  },
  preview: {
    marginTop: 6,
  },
  errorBox: {
    backgroundColor: theme.colors.status.danger.bg,
    borderWidth: 1,
    borderColor: theme.colors.status.danger.border,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
  },
  categoryButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    minHeight: 44,
    gap: theme.spacing.sm,
  },
  categoryLabel: {
    flexShrink: 1,
    textAlign: 'right' as const,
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
});
