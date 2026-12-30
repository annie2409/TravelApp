import Image from 'next/image';

import airplane from './airplane.png';

/** Pair with visible brand text or a labeled control. */
export default function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <Image
      src={airplane}
      alt=""
      width={size}
      height={size}
      className="shrink-0"
      unoptimized
    />
  );
}
