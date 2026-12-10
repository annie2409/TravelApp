import type { LocationResult } from '@/lib/locationSearch';
import { LocationSearch } from '@/components/ui/LocationSearch';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Label';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { PLACE_CATEGORIES } from '@/features/places/categories';
import { getApiErrorMessage, placesApi } from '@/lib/api/places';
import type { Place } from '@/types/place';
import { theme } from '@/theme/tokens';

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
  const [tab, setTab] = useState<Tab>('url');

  const [url, setUrl] = useState('');
  const [hintName, setHintName] = useState('');
  const [hintLat, setHintLat] = useState('');
  const [hintLng, setHintLng] = useState('');
  const [urlError, setUrlError] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<LocationResult | null>(null);
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [manualError, setManualError] = useState('');
  const [manualLoading, setManualLoading] = useState(false);

  const reset = () => {
    setTab('url');
    setUrl('');
    setHintName('');
    setHintLat('');
    setHintLng('');
    setUrlError('');
    setName('');
    setAddress('');
    setSelectedLocation(null);
    setLat('');
    setLng('');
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
      if (hintLat.trim()) hint.lat = parseFloat(hintLat);
      if (hintLng.trim()) hint.lng = parseFloat(hintLng);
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
    if (!name.trim()) {
      setManualError('Name is required.');
      return;
    }
    setManualLoading(true);
    setManualError('');
    try {
      const tagList = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await placesApi.create({
        name: name.trim(),
        address: address.trim() || undefined,
        googlePlaceId: selectedLocation?.placeId || undefined,
        lat: lat ? parseFloat(lat) : undefined,
        lng: lng ? parseFloat(lng) : undefined,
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
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <Text variant="heading">Add a Place</Text>
          <Pressable onPress={handleClose} accessibilityRole="button">
            <Text variant="body" color={theme.colors.sand[300]}>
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
                color={
                  tab === t
                    ? theme.colors.textPrimary
                    : theme.colors.textMuted
                }
              >
                {t === 'url' ? 'Paste URL' : 'Manual'}
              </Text>
            </Pressable>
          ))}
        </View>

        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
        >
          {tab === 'url' ? (
            <View style={styles.fields}>
              {urlError ? (
                <View style={styles.errorBox}>
                  <Text variant="caption" color="#9c3e2e">
                    {urlError}
                  </Text>
                </View>
              ) : null}
              <View>
                <Label>URL *</Label>
                <TextInput
                  value={url}
                  onChangeText={setUrl}
                  placeholder="https://maps.google.com/… or Place ID"
                  placeholderTextColor={theme.colors.textMuted}
                  multiline
                  numberOfLines={3}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, styles.multiline]}
                />
              </View>
              <Text variant="caption" color={theme.colors.textMuted}>
                Optional hints to help parsing:
              </Text>
              <TextField
                label="Place name (hint)"
                value={hintName}
                onChangeText={setHintName}
              />
              <View style={styles.row}>
                <View style={styles.half}>
                  <TextField
                    label="Lat (hint)"
                    value={hintLat}
                    onChangeText={setHintLat}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.half}>
                  <TextField
                    label="Lng (hint)"
                    value={hintLng}
                    onChangeText={setHintLng}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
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
                  <Text variant="caption" color="#9c3e2e">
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
                onChangeText={value => {
                  setAddress(value);
                  if (selectedLocation) {
                    if (lat === String(selectedLocation.lat)) setLat('');
                    if (lng === String(selectedLocation.lng)) setLng('');
                    setSelectedLocation(null);
                  }
                }}
                onSelect={place => { setSelectedLocation(place); setLat(String(place.lat)); setLng(String(place.lng)); if (!name.trim()) setName(place.name); }}
                placeholder="123 Main St, City, Country"
              />
              <View style={styles.row}>
                <View style={styles.half}>
                  <TextField
                    label="Latitude"
                    value={lat}
                    onChangeText={setLat}
                    keyboardType="decimal-pad"
                    placeholder="48.8566"
                  />
                </View>
                <View style={styles.half}>
                  <TextField
                    label="Longitude"
                    value={lng}
                    onChangeText={setLng}
                    keyboardType="decimal-pad"
                    placeholder="2.3522"
                  />
                </View>
              </View>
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
                            ? theme.colors.onAccent
                            : theme.colors.textSecondary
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
                disabled={!name.trim()}
                onPress={() => {
                  void handleManualSubmit();
                }}
              />
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing['2xl'],
    paddingBottom: theme.spacing.md,
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: theme.spacing['2xl'],
    padding: theme.spacing.xs,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: theme.spacing.xs,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: theme.radii.sm,
  },
  tabActive: {
    backgroundColor: theme.colors.background,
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
    width: '100%',
    minHeight: 44,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    color: theme.colors.textPrimary,
  },
  multiline: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  half: {
    flex: 1,
  },
  errorBox: {
    backgroundColor: '#fdf2f0',
    borderWidth: 1,
    borderColor: '#f2c3b9',
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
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
    backgroundColor: theme.colors.sand[400],
    borderColor: theme.colors.sand[400],
  },
});
