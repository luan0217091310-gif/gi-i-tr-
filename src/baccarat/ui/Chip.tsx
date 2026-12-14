import { shortGold } from '../../ui/format';

const CHIP_COLORS: Record<number, { fill: string; ring: string; text: string }> = {
  1_000: { fill: '#f1f5f9', ring: '#334155', text: '#0f172a' },
  5_000: { fill: '#dc2626', ring: '#ffffff', text: '#ffffff' },
  10_000: { fill: '#2563eb', ring: '#ffffff', text: '#ffffff' },
  20_000: { fill: '#0d9488', ring: '#ffffff', text: '#ffffff' },
  50_000: { fill: '#16a34a', ring: '#ffffff', text: '#ffffff' },
  100_000: { fill: '#1e293b', ring: '#f5c542', text: '#fef3c7' },
  200_000: { fill: '#b45309', ring: '#fde68a', text: '#ffffff' },
  500_000: { fill: '#7c3aed', ring: '#ffffff', text: '#ffffff' },
  1_000_000: { fill: '#d4a017', ring: '#111827', text: '#111827' },
};

export function chipColor(v: number) {
  const keys = Object.keys(CHIP_COLORS)
    .map(Number)
    .sort((a, b) => a - b);
  let k = keys[0];
  for (const x of keys) if (v >= x) k = x;
  return CHIP_COLORS[k];
}

/** Phỉnh vàng ảo (SVG nguyên bản). */
export function Chip({ value, label, selected }: { value: number; label?: string; selected?: boolean }) {
  const c = chipColor(value);
  const text = label ?? shortGold(value);
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
      {selected && <circle cx="50" cy="50" r="49" fill="none" stroke="#fde68a" strokeWidth="4" />}
      <circle cx="50" cy="50" r="44" fill={c.fill} stroke="#00000066" strokeWidth="2" />
      {Array.from({ length: 6 }).map((_, i) => (
        <rect key={i} x="44" y="7" width="12" height="15" rx="2" fill={c.ring} opacity="0.9" transform={`rotate(${i * 60} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="29" fill={c.fill} stroke={c.ring} strokeWidth="2.5" strokeDasharray="5 4" />
      <text
        x="50"
        y="50"
        dy="0.36em"
        textAnchor="middle"
        fontSize={text.length > 4 ? 20 : 25}
        fontWeight="800"
        fill={c.text}
        fontFamily="'Be Vietnam Pro', system-ui, sans-serif"
      >
        {text}
      </text>
    </svg>
  );
}
