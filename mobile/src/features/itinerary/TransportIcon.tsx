import Svg, { Path } from 'react-native-svg';
import type { TransportModeName } from '@/lib/dayRoutePlanner';

const car = 'M3 11l2.4-5A2 2 0 0 1 7.2 5h9.6a2 2 0 0 1 1.8 1L21 11v7H3zM3 11h18M6 14.5h2m8 0h2M5 18v2m14-2v2';

const paths: Record<TransportModeName, string> = {
  Walking: 'M13 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM6 13l1-4 5-1 4 5h3M12 8l-2 7-4 6m4-6 5 2 1 5',
  Driving: car,
  'Taxi / Ride Share': car + 'M9 5V2h6v3',
  'Public Transport': 'M5 6q0-3 3-3h8q3 0 3 3v9q0 3-3 3H8q-3 0-3-3zM5 11h14M12 3v8M8 14.5h1m6 0h1M9 18l-3 3m9-3 3 3',
  Cycling: 'M5 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm14 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 17l4-8h7l-5 8H5zm6 0L8 6H6m8-2h2l3 13',
};

export function TransportIcon({ mode, color, size = 20 }: {
  mode: TransportModeName;
  color: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={paths[mode]} fill="none" stroke={color} strokeWidth={1.8}
        strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
