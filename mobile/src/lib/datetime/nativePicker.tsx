import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';

export type NativePickerMode = 'date' | 'time';

export interface OpenAndroidPickerParams {
  mode: NativePickerMode;
  value: Date;
  minimumDate?: Date;
  maximumDate?: Date;
  accentColor: string;
  secondaryColor: string;
  dangerColor: string;
  canClear: boolean;
  onSelect: (selected: Date) => void;
  onClear?: () => void;
}

export function openAndroidDateTimeDialog(
  params: OpenAndroidPickerParams
): void {
  if (Platform.OS !== 'android') return;

  DateTimePickerAndroid.open({
    mode: params.mode,
    display: 'default',
    value: params.value,
    minimumDate: params.mode === 'date' ? params.minimumDate : undefined,
    maximumDate: params.mode === 'date' ? params.maximumDate : undefined,
    positiveButton: {
      label: 'Set',
      textColor: params.accentColor,
    },
    negativeButton: {
      label: 'Cancel',
      textColor: params.secondaryColor,
    },
    ...(params.canClear && params.onClear
      ? {
          neutralButton: {
            label: 'Clear',
            textColor: params.dangerColor,
          },
        }
      : {}),
    onChange: (event: DateTimePickerEvent, selectedDate?: Date) => {
      if (event.type === 'neutralButtonPressed') {
        params.onClear?.();
        return;
      }
      if (event.type === 'set' && selectedDate) {
        params.onSelect(selectedDate);
      }
    },
  });
}

export interface InlineIOSPickerProps {
  mode: NativePickerMode;
  value: Date;
  minimumDate?: Date;
  maximumDate?: Date;
  isDark: boolean;
  accentColor: string;
  textColor: string;
  onSelect: (selected: Date) => void;
}

export function InlineIOSDateTimePicker({
  mode,
  value,
  minimumDate,
  maximumDate,
  isDark,
  accentColor,
  textColor,
  onSelect,
}: InlineIOSPickerProps) {
  return (
    <DateTimePicker
      mode={mode}
      display={mode === 'date' ? 'inline' : 'spinner'}
      value={value}
      minimumDate={mode === 'date' ? minimumDate : undefined}
      maximumDate={mode === 'date' ? maximumDate : undefined}
      themeVariant={isDark ? 'dark' : 'light'}
      accentColor={accentColor}
      textColor={textColor}
      onChange={(_event: DateTimePickerEvent, selectedDate?: Date) => {
        if (selectedDate) {
          onSelect(selectedDate);
        }
      }}
    />
  );
}
