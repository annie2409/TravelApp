import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { TextField } from '@/components/ui/TextField';
import { Text } from '@/components/ui/Text';
import { searchLocations, type LocationResult } from '@/lib/locationSearch';
import { theme } from '@/theme/tokens';

interface Props {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onSelect?: (place: LocationResult) => void;
  placeholder?: string;
}

export function LocationSearch({
  label,
  value,
  onChangeText,
  onSelect,
  placeholder,
}: Props) {
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<LocationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<object>({});
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => () => clearTimeout(blurTimer.current), []);
  useEffect(() => {
    const current = {};
    request.current = current;
    const controller = new AbortController();
    setResults([]);
    setError('');
    setLoading(false);
    if (
      !focused ||
      value.trim().length < 2 ||
      /^https?:\/\//i.test(value.trim())
    )
      return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const locations = await searchLocations(value, controller.signal);
        if (current !== request.current) return;
        setResults(locations);
        if (!locations.length)
          setError('No matching locations. Try adding a city or country.');
      } catch {
        if (current === request.current)
          setError(
            'Location suggestions are temporarily unavailable. You can still enter a location.',
          );
      } finally {
        if (current === request.current) setLoading(false);
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
      request.current = {};
    };
  }, [value, focused]);

  const select = (place: LocationResult) => {
    clearTimeout(blurTimer.current);
    request.current = {};
    onChangeText(place.address);
    onSelect?.(place);
    setResults([]);
    setFocused(false);
  };

  return (
    <View>
      <TextField
        label={label}
        accessibilityLabel={label}
        accessibilityRole="combobox"
        value={value}
        placeholder={placeholder}
        autoCorrect={false}
        onChangeText={(text) => {
          request.current = {};
          setFocused(true);
          onChangeText(text);
        }}
        onFocus={() => {
          clearTimeout(blurTimer.current);
          setFocused(true);
        }}
        onBlur={() => {
          blurTimer.current = setTimeout(() => setFocused(false), 150);
        }}
      />
      {results.length > 0 && (
        <View style={styles.dropdown}>
          <ScrollView
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            {results.map((place) => (
              <Pressable
                key={place.id}
                accessibilityRole="button"
                accessibilityLabel={place.address}
                style={styles.result}
                onPress={() => select(place)}
              >
                <Text variant="bodySmall">{place.address}</Text>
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
            <Text variant="caption" color={theme.colors.textMuted}>
              © OpenStreetMap contributors
            </Text>
          </Pressable>
        </View>
      )}
      {loading && (
        <Text variant="caption" accessibilityLiveRegion="polite">
          Finding locations…
        </Text>
      )}
      {error ? (
        <Text variant="caption" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dropdown: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  list: { maxHeight: 180 },
  result: { paddingHorizontal: 12, paddingVertical: 12, minHeight: 44 },
  credit: { paddingHorizontal: 12, paddingVertical: 8 },
});
