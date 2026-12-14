import { memo } from 'react';

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

/** Viên xúc xắc 3D vẽ bằng SVG sắc nét (mặt 1 & 4 chấm đỏ kiểu truyền thống Việt Nam). */
export const Dice3D = memo(function Dice3D({ value, size = 56, tilt = 0 }: { value: number; size?: number; tilt?: number }) {
  const face = Math.min(6, Math.max(1, Math.round(value)));
  const pips = PIPS[face] ?? PIPS[1];
  const isRed = face === 1 || face === 4;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{
        transform: `rotate(${tilt}deg)`,
        filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.55))',
      }}
      aria-label={`Xúc xắc mặt ${face}`}
    >
      <rect x="5" y="5" width="90" height="90" rx="20" fill="#fbfcfe" stroke="#cbd5e1" strokeWidth="3" />
      <rect x="10" y="10" width="80" height="80" rx="15" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1.5" />
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={face === 1 ? 13 : 9.5}
          fill={isRed ? '#dc2626' : '#0f172a'}
        />
      ))}
    </svg>
  );
});
