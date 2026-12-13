import { useEffect, useState } from 'react';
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
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import type { Place } from '@/types/place';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type Tab = 'url' | 'manual';

type AddPlaceModalProps = {
  visible: boolean;
  onClose: () => void;
  onCreated: (place: Place) => void;
};

export function AddPlaceModal({
  visible,
  onClose,
  onCreated,
}: AddPlaceModalProps) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('url');

  const [url, setUrl] = useState('');
  const [hintName, setHintName] = useState('');
  const [resolvedPreviewAddress, setResolvedPreviewAddress] = useState('');
  const [urlError, setUrlError] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<LocationResult | null>(
    null
  );
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [manualError, setManualError] = useState('');
  const [manualLoading, setManualLoading] = useState(false);

  useEffect(() => {
    const trimmed = url.trim();
    if (!trimmed || !isGoogleMapsUrlInput(trimmed)) {
      setResolvedPreviewAddress('');
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const resolved = await resolveMobilePlaceInput(
        trimmed,
        controller.signal
      ).catch(() => null);
      if (controller.signal.aborted || !resolved) return;
      setHintName((prev) => (prev.trim() ? prev : resolved.name));
      setResolvedPreviewAddress(resolved.address || resolved.name);
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url]);

  const reset = () => {
    setTab('url');
    setUrl('');
    setHintName('');
    setResolvedPreviewAddress('');
    setUrlError('');
    setName('');
    setAddress('');
    setSelectedPlace(null);
    setCategory('');
    setTags('');
    setManualError('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleUrlSubmit = async () => {
    if (!url.trim()) return;
    setUrlLoading(true);
    setUrlError('');
    try {
      const hint: Record<string, unknown> = {};
      if (hintName.trim()) hint.name = hintName.trim();
      const res = await placesApi.importUrl({
        url: url.trim(),
        hint: Object.keys(hint).length ? hint : undefined,
      });
      onCreated(res.data);
      handleClose();
    } catch (err: unknown) {
      setUrlError(getApiErrorMessage(err, 'Could not import this place.'));
    } finally {
      setUrlLoading(false);
    }
  };

  const handleManualSubmit = async () => {
    setManualLoading(true);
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
        setManualLoading(false);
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
        category: category || undefined,
        tags: tagList.length ? tagList : undefined,
      });
      onCreated(res.data);
      handleClose();
    } catch (err: unknown) {
      setManualError(
        getApiErrorMessage(err, 'Something went wrong. Please try again.')
      );
    } finally {
      setManualLoading(false);
    }
  };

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
          <Text variant="heading">Add a Place</Text>
          <Pressable onPress={handleClose} accessibilityRole="button">
            <Text variant="body" color={colors.accentText}>
              Close
            </Text>
          </Pressable>
        </View>

        <View style={styles.tabs}>
          {(['url', 'manual'] as Tab[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              style={[styles.tab, tab === t && styles.tabActive]}
            >
              <Text
                variant="button"
                color={tab === t ? colors.accentPrimaryFg : colors.textSecondary}
              >
                {t === 'url' ? 'Paste URL' : 'Manual'}
              </Text>
            </Pressable>
          ))}
        </View>

        <KeyboardAwareScrollView contentContainerStyle={styles.form}>
          {tab === 'url' ? (
            <View style={styles.fields}>
              {urlError ? (
                <View style={styles.errorBox}>
                  <Text variant="caption" color={colors.status.danger.fg}>
                    {urlError}
                  </Text>
                </View>
              ) : null}
              <View>
                <Label>Google Maps URL *</Label>
                <KeyboardAwareTextInput
                  value={url}
                  onChangeText={setUrl}
                  placeholder="https://www.google.com/maps/place/… or https://maps.app.goo.gl/…"
                  placeholderTextColor={colors.textMuted}
                  keyboardAppearance={isDark ? 'dark' : 'light'}
                  multiline
                  numberOfLines={3}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, styles.multiline]}
                />
                {resolvedPreviewAddress ? (
                  <Text
                    variant="caption"
                    color={colors.textMuted}
                    style={styles.preview}
                  >
                    Resolved: {resolvedPreviewAddress}
                  </Text>
                ) : null}
              </View>
              <TextField
                label="Place name (optional)"
                placeholder="Auto-filled from link when available"
                value={hintName}
                onChangeText={setHintName}
              />
              <Button
                label={urlLoading ? 'Importing…' : 'Import'}
                loading={urlLoading}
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
                label={manualLoading ? 'Saving…' : 'Add Place'}
                loading={manualLoading}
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
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing['2xl'],
    paddingBottom: theme.spacing.md,
  },
  tabs: {
    flexDirection: 'row' as const,
    marginHorizontal: theme.spacing['2xl'],
    padding: 4,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    gap: theme.spacing.xs,
  },
  tab: {
    flex: 1,
    alignItems: 'center' as const,
    paddingVertical: 10,
    borderRadius: theme.radii.sm,
  },
  tabActive: {
    backgroundColor: theme.colors.accentPrimary,
  },
  form: {
    padding: theme.spacing['2xl'],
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
  categoryWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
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
});
