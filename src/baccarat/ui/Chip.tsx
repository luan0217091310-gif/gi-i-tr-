import { useId } from 'react';
import { shortGold } from '../../ui/format';

interface ChipTone {
  /** màu mặt phỉnh */
  fill: string;
  /** màu miếng khảm ở viền và vòng chỉ */
  inlay: string;
  /** màu chữ mệnh giá */
  text: string;
}

const CHIP_COLORS: Record<number, ChipTone> = {
  1_000: { fill: '#ece3d3', inlay: '#3a2820', text: '#1c1411' },
  5_000: { fill: '#c8352a', inlay: '#f6ecdc', text: '#fffaf2' },
  10_000: { fill: '#2f62d0', inlay: '#f6ecdc', text: '#fffaf2' },
  20_000: { fill: '#0f8f80', inlay: '#f6ecdc', text: '#fffaf2' },
  50_000: { fill: '#1f9a4f', inlay: '#f6ecdc', text: '#fffaf2' },
  100_000: { fill: '#2a2326', inlay: '#e0b257', text: '#f8e3b0' },
  200_000: { fill: '#c0621c', inlay: '#fbe3b0', text: '#fffaf2' },
  500_000: { fill: '#7840e0', inlay: '#f6ecdc', text: '#fffaf2' },
  1_000_000: { fill: '#d6a52c', inlay: '#2a2326', text: '#2a1a08' },
};

export function chipColor(v: number): ChipTone {
  const keys = Object.keys(CHIP_COLORS)
    .map(Number)
    .sort((a, b) => a - b);
  let k = keys[0];
  for (const x of keys) if (v >= x) k = x;
  return CHIP_COLORS[k];
}

/** Pha màu với trắng (amt > 0) hoặc đen (amt < 0). */
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const t = amt >= 0 ? 255 : 0;
    return Math.round(c + (t - c) * Math.abs(amt));
  });
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Phỉnh vàng ảo dạng khối (SVG nguyên bản): mép dày phía dưới, 6 miếng khảm ở viền,
 * mặt chuyển sắc, vệt bóng nửa trên và vòng chỉ đứt bên trong. Hiệu ứng nổi khi rê/chọn nằm ở lớp CSS .phinh.
 */
export function Chip({ value, label, selected }: { value: number; label?: string; selected?: boolean }) {
  const c = chipColor(value);
  const text = label ?? shortGold(value);
  const uid = useId().replace(/:/g, '');
  const face = `pf${uid}`;
  const gloss = `pg${uid}`;
  const side = shade(c.fill, -0.42);
  const sideInlay = shade(c.inlay, -0.3);
  const lines = text.split('\n');
  const longest = Math.max(...lines.map((l) => l.length));
  const fontSize = lines.length > 1 ? 20 : longest > 4 ? 19 : longest > 3 ? 22 : 25;

  return (
    <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={face} cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor={shade(c.fill, 0.22)} />
          <stop offset="0.55" stopColor={c.fill} />
          <stop offset="1" stopColor={shade(c.fill, -0.18)} />
        </radialGradient>
        <linearGradient id={gloss} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.38" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* vòng sáng khi đang chọn */}
      {selected && <circle cx="50" cy="48" r="48.5" fill="none" stroke="#fde7a6" strokeWidth="3.5" opacity="0.95" />}

      {/* mép dày: thân phỉnh lộ ra phía dưới, có sọc khảm */}
      <circle cx="50" cy="53" r="43" fill={side} />
      {[-38, 38, 0].map((dx) => (
        <rect key={dx} x={50 + dx - 4} y={86} width="8" height="9" rx="1.5" fill={sideInlay} opacity="0.85" transform={`rotate(${dx * 0.9} 50 53)`} />
      ))}

      {/* mặt phỉnh */}
      <circle cx="50" cy="47" r="43" fill={`url(#${face})`} />
      <circle cx="50" cy="47" r="43" fill="none" stroke="#000" strokeOpacity="0.28" strokeWidth="1.5" />
      {Array.from({ length: 6 }).map((_, i) => (
        <rect key={i} x="44" y="4.5" width="12" height="13" rx="2.2" fill={c.inlay} opacity="0.95" transform={`rotate(${i * 60 + 30} 50 47)`} />
      ))}

      {/* lòng phỉnh hơi lõm + vòng chỉ */}
      <circle cx="50" cy="47" r="30" fill={shade(c.fill, -0.08)} />
      <circle cx="50" cy="47" r="30" fill="none" stroke="#000" strokeOpacity="0.22" strokeWidth="1.2" />
      <circle cx="50" cy="47" r="26.5" fill="none" stroke={c.inlay} strokeWidth="2" strokeDasharray="4.5 3.5" opacity="0.9" />

      {/* vệt bóng nửa trên */}
      <path d="M12 40 A38 34 0 0 1 88 40 Q50 30 12 40 Z" fill={`url(#${gloss})`} />

      <text
        x="50"
        y="47"
        dy={lines.length > 1 ? undefined : '0.36em'}
        textAnchor="middle"
        fontSize={fontSize}
        fontWeight="800"
        fill={c.text}
        stroke={shade(c.fill, -0.5)}
        strokeOpacity="0.35"
        strokeWidth="1.2"
        paintOrder="stroke"
        fontFamily="'Phudu Variable', 'Be Vietnam Pro', system-ui, sans-serif"
      >
        {lines.length > 1
          ? lines.map((l, i) => (
              <tspan key={i} x="50" dy={i === 0 ? `${-0.5 * (lines.length - 1) * 1.05 + 0.36}em` : '1.05em'}>
                {l}
              </tspan>
            ))
          : text}
      </text>
    </svg>
  );
}
