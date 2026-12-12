import { useEffect, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  resolveMobilePlaceInput,
  searchLocations,
  type LocationResult,
} from '@/lib/locationSearch';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

interface LocationSearchProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onSelect?: (place: LocationResult) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

export function LocationSearch({
  label,
  value,
  onChangeText,
  onSelect,
  placeholder = 'Search for a place or paste a Google Maps link',
  autoFocus,
}: LocationSearchProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<LocationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [resolvingLink, setResolvingLink] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const requestSeq = useRef(0);
  const suppressNextSearch = useRef(false);
  const pressingOptionRef = useRef(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const callbacksRef = useRef({ onChangeText, onSelect });
  callbacksRef.current = { onChangeText, onSelect };

  useEffect(() => () => clearTimeout(blurTimer.current), []);

  // Auto-resolve pasted Google Maps links (full, @lat,lng/query, or shortened maps.app.goo.gl / goo.gl/maps)
  useEffect(() => {
    const trimmed = value.trim();
    if (!trimmed) {
      setResolvingLink(false);
      setStatusMessage('');
      return;
    }
    if (!isGoogleMapsUrlInput(trimmed)) {
      setResolvingLink(false);
      return;
    }

    const seq = ++requestSeq.current;
    const controller = new AbortController();
    setResults([]);
    setOpen(false);
    setLoading(false);
    setResolvingLink(true);
    setStatusMessage('');

    const timer = setTimeout(async () => {
      try {
        const resolved = await resolveMobilePlaceInput(
          trimmed,
          controller.signal
        );
        if (seq !== requestSeq.current) return;
        if (!resolved) {
          setStatusMessage(
            'Could not resolve that Google Maps link. Try typing the place name instead.'
          );
          return;
        }
        suppressNextSearch.current = true;
        const humanAddress = resolved.address || resolved.name;
        callbacksRef.current.onChangeText(humanAddress);
        callbacksRef.current.onSelect?.({
          id: resolved.placeId
            ? `gpid:${resolved.placeId}`
            : `resolved:${humanAddress}`,
          name: resolved.name,
          address: humanAddress,
          lat: resolved.lat ?? NaN,
          lng: resolved.lng ?? NaN,
          placeId: resolved.placeId,
          source: resolved.source,
        });
        setStatusMessage('Location imported from Google Maps.');
      } catch {
        if (seq === requestSeq.current) {
          setStatusMessage(
            'Could not resolve that Google Maps link. Try typing the place name instead.'
          );
        }
      } finally {
        if (seq === requestSeq.current) {
          setResolvingLink(false);
        }
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  // Debounced worldwide autocomplete suggestions
  useEffect(() => {
    if (suppressNextSearch.current) {
      suppressNextSearch.current = false;
      return;
    }

    const trimmed = value.trim();
    if (
      !open ||
      trimmed.length < 2 ||
      isGoogleMapsUrlInput(trimmed) ||
      /^https?:\/\//i.test(trimmed)
    ) {
      if (trimmed.length < 2) {
        setResults([]);
        setLoading(false);
      }
      return;
    }

    const seq = ++requestSeq.current;
    const controller = new AbortController();
    setStatusMessage('');

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const locations = await searchLocations(trimmed, controller.signal);
        if (seq !== requestSeq.current) return;
        setResults(locations);
        if (locations.length === 0) {
          setStatusMessage(
            'No matching locations. Try adding a city or country.'
          );
        }
      } catch {
        if (seq === requestSeq.current) {
          setResults([]);
          setStatusMessage(
            'Location suggestions are temporarily unavailable. You can still enter a location.'
          );
        }
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  const select = (place: LocationResult) => {
    clearTimeout(blurTimer.current);
    pressingOptionRef.current = false;
    requestSeq.current += 1;
    suppressNextSearch.current = true;
    setStatusMessage('');
    onChangeText(place.address);
    onSelect?.(place);
    setResults([]);
    setOpen(false);
  };

  const showDropdown = open && results.length > 0;

  return (
    <View style={styles.container}>
      <TextField
        label={label}
        accessibilityLabel={label}
        accessibilityRole="combobox"
        value={value}
        placeholder={placeholder}
        autoCorrect={false}
        autoFocus={autoFocus}
        onChangeText={(text) => {
          clearTimeout(blurTimer.current);
          requestSeq.current += 1;
          setStatusMessage('');
          setOpen(true);
          onChangeText(text);
        }}
        onFocus={() => {
          clearTimeout(blurTimer.current);
          setOpen(true);
        }}
        onBlur={() => {
          clearTimeout(blurTimer.current);
          blurTimer.current = setTimeout(() => {
            if (!pressingOptionRef.current) {
              setOpen(false);
            }
          }, 220);
        }}
      />

      {showDropdown ? (
        <View style={styles.dropdown}>
          <ScrollView
            style={styles.list}
            keyboardShouldPersistTaps="always"
            nestedScrollEnabled
          >
            {results.map((place, index) => (
              <Pressable
                key={place.id}
                accessibilityRole="button"
                accessibilityLabel={place.address}
                onPressIn={() => {
                  pressingOptionRef.current = true;
                  clearTimeout(blurTimer.current);
                }}
                onPressOut={() => {
                  setTimeout(() => {
                    pressingOptionRef.current = false;
                  }, 120);
                }}
                onPress={() => select(place)}
                style={({ pressed }) => [
                  styles.result,
                  index > 0 && styles.resultDivider,
                  pressed && styles.resultPressed,
                ]}
              >
                <Text variant="bodySmall" numberOfLines={1} style={styles.primary}>
                  {place.name}
                </Text>
                {place.address !== place.name ? (
                  <Text
                    variant="caption"
                    color={colors.textMuted}
                    numberOfLines={1}
                  >
                    {place.address}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </ScrollView>
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              void Linking.openURL('https://www.openstreetmap.org/copyright')
            }
            style={styles.credit}
          >
            <Text variant="caption" color={colors.textMuted}>
              {results[0]?.source === 'google'
                ? 'Powered by Google'
                : 'Suggestions © OpenStreetMap contributors'}
              {loading ? ' · Updating…' : ''}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {resolvingLink ? (
        <Text
          variant="caption"
          color={colors.textMuted}
          accessibilityLiveRegion="polite"
          style={styles.status}
        >
          Importing place from Google Maps link…
        </Text>
      ) : null}

      {!resolvingLink && loading && !showDropdown ? (
        <Text
          variant="caption"
          color={colors.textMuted}
          accessibilityLiveRegion="polite"
          style={styles.status}
        >
          Finding locations…
        </Text>
      ) : null}

      {!resolvingLink && !loading && statusMessage ? (
        <Text
          variant="caption"
          color={colors.textMuted}
          accessibilityLiveRegion="polite"
          style={styles.status}
        >
          {statusMessage}
        </Text>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  container: {
    zIndex: 20,
  },
  dropdown: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    overflow: 'hidden' as const,
    ...theme.shadows.sm,
  },
  list: {
    maxHeight: 196,
  },
  result: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    minHeight: 46,
    justifyContent: 'center' as const,
    gap: 2,
  },
  resultDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.borderSubtle,
  },
  resultPressed: {
    backgroundColor: theme.colors.accentSoft,
  },
  primary: {
    fontFamily: theme.fontFamilies.bodyMedium,
  },
  credit: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.inputBg,
  },
  status: {
    marginTop: 4,
  },
});
