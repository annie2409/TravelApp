import { useEffect, useState } from 'react';
import { Keyboard, Platform, type KeyboardEvent } from 'react-native';

export type KeyboardMetricsState = {
  keyboardHeight: number;
  keyboardScreenY: number | null;
  isKeyboardVisible: boolean;
};

const CLOSED_STATE: KeyboardMetricsState = {
  keyboardHeight: 0,
  keyboardScreenY: null,
  isKeyboardVisible: false,
};

/**
 * Tracks live software keyboard height and top-edge window Y coordinate across
 * iOS (will/did show, frame change, will/did hide) and Android (did show/hide).
 */
export function useKeyboardMetrics(): KeyboardMetricsState {
  const [metrics, setMetrics] = useState<KeyboardMetricsState>(() => {
    const current = Keyboard.metrics?.();
    if (current && current.height > 0) {
      return {
        keyboardHeight: current.height,
        keyboardScreenY:
          typeof current.screenY === 'number' ? current.screenY : null,
        isKeyboardVisible: true,
      };
    }
    return CLOSED_STATE;
  });

  useEffect(() => {
    const handleShowOrChange = (event: KeyboardEvent) => {
      const height = event.endCoordinates?.height ?? 0;
      const screenY =
        typeof event.endCoordinates?.screenY === 'number'
          ? event.endCoordinates.screenY
          : null;
      if (height <= 0) {
        setMetrics(CLOSED_STATE);
        return;
      }
      setMetrics((prev) => {
        if (
          prev.isKeyboardVisible &&
          prev.keyboardHeight === height &&
          prev.keyboardScreenY === screenY
        ) {
          return prev;
        }
        return {
          keyboardHeight: height,
          keyboardScreenY: screenY,
          isKeyboardVisible: true,
        };
      });
    };

    const handleHide = () => {
      setMetrics((prev) => (prev.isKeyboardVisible ? CLOSED_STATE : prev));
    };

    const subscriptions =
      Platform.OS === 'ios'
        ? [
            Keyboard.addListener('keyboardWillShow', handleShowOrChange),
            Keyboard.addListener('keyboardDidShow', handleShowOrChange),
            Keyboard.addListener('keyboardWillChangeFrame', handleShowOrChange),
            Keyboard.addListener('keyboardWillHide', handleHide),
            Keyboard.addListener('keyboardDidHide', handleHide),
          ]
        : [
            Keyboard.addListener('keyboardDidShow', handleShowOrChange),
            Keyboard.addListener('keyboardDidHide', handleHide),
          ];

    return () => {
      for (const sub of subscriptions) {
        sub.remove();
      }
    };
  }, []);

  return metrics;
}
