import { memo, useId } from 'react';
import { type Card as CardId, RANK_LABELS, rankOf, suitOf } from '../../engine/cards';

/** Màu chất: 2 màu (♥♦ đỏ, ♠♣ đen) hoặc 4 màu (♠ đen, ♣ xanh lá, ♦ xanh dương, ♥ đỏ). */
export function suitColor(suit: number, fourColor: boolean): string {
  if (fourColor) return ['#0f172a', '#15803d', '#1d4ed8', '#c81e1e'][suit];
  return suit >= 2 ? '#c81e1e' : '#0f172a';
}

/** Hình chất vẽ bằng SVG (khung 100×100), không phụ thuộc font. */
export function SuitShape({ suit, fill }: { suit: number; fill: string }) {
  switch (suit) {
    case 3:
      return (
        <path
          d="M50 90 C22 68 6 52 6 33 C6 17 18 7 32 7 C41 7 47 12 50 19 C53 12 59 7 68 7 C82 7 94 17 94 33 C94 52 78 68 50 90 Z"
          fill={fill}
        />
      );
    case 2:
      return <path d="M50 4 L86 50 L50 96 L14 50 Z" fill={fill} />;
    case 0:
      return (
        <path
          d="M50 5 C62 24 92 40 92 60 C92 74 81 82 69 82 C61 82 55 78 52 73 C53 82 57 90 65 96 L35 96 C43 90 47 82 48 73 C45 78 39 82 31 82 C19 82 8 74 8 60 C8 40 38 24 50 5 Z"
          fill={fill}
        />
      );
    default:
      return (
        <g fill={fill}>
          <circle cx="50" cy="27" r="19" />
          <circle cx="28" cy="56" r="19" />
          <circle cx="72" cy="56" r="19" />
          <path d="M45 52 C45 75 41 87 33 96 L67 96 C59 87 55 75 55 52 Z" />
        </g>
      );
  }
}

export function SuitIcon({ suit, size = '1em', fourColor = false, color }: { suit: number; size?: string; fourColor?: boolean; color?: string }) {
  return (
    <svg viewBox="0 0 100 100" style={{ width: size, height: size, display: 'inline-block', verticalAlign: '-0.12em' }}>
      <SuitShape suit={suit} fill={color ?? suitColor(suit, fourColor)} />
    </svg>
  );
}

interface CardProps {
  card: CardId;
  fourColor?: boolean;
  dim?: boolean;
  highlight?: boolean;
  className?: string;
}

/**
 * Lá bài SVG sắc nét: nền ngà nguyên khối (không dùng shared gradient ID để tránh lỗi ẩn/đảo màu),
 * góc trên-trái to rõ cho bài xoè 13 lá, viền nổi khi được chọn hoặc HLV gợi ý.
 */
export const CardFace = memo(function CardFace({ card, fourColor = false, dim, highlight, className }: CardProps) {
  const r = rankOf(card);
  const s = suitOf(card);
  const color = suitColor(s, fourColor);
  const label = RANK_LABELS[r];
  const isFace = r >= 8 && r <= 10;
  const isTwoCard = r === 12;
  const narrow = label === '10';

  return (
    <svg
      viewBox="0 0 100 140"
      className={className}
      style={{ display: 'block', width: '100%', height: '100%', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.42))' }}
    >
      {/* Nền lá bài trắng ngà nguyên khối */}
      <rect
        x="1.5"
        y="1.5"
        width="97"
        height="137"
        rx="10"
        fill="#fbfcfe"
        stroke={highlight ? '#f59e0b' : '#94a3b8'}
        strokeWidth={highlight ? 4.5 : 1.6}
      />
      {/* Viền mảnh bên trong tạo chiều sâu */}
      <rect x="4.5" y="4.5" width="91" height="131" rx="7.5" fill="none" stroke={highlight ? '#fde68a' : '#e2e8f0'} strokeWidth="1" />

      {/* Chỉ số góc trên-trái (to, dễ đọc khi bài xoè chồng nhau) */}
      <text
        x={narrow ? 5 : 9}
        y="34"
        fontSize={narrow ? 28 : 33}
        fontWeight="800"
        fill={color}
        fontFamily="'Be Vietnam Pro', system-ui, sans-serif"
        letterSpacing={narrow ? -2.2 : 0}
      >
        {label}
      </text>
      <g transform="translate(8 40) scale(0.25)">
        <SuitShape suit={s} fill={color} />
      </g>

      {/* Điểm nhấn giữa lá */}
      {isFace ? (
        <g>
          <rect x="33" y="50" width="58" height="78" rx="7" fill={color} opacity="0.07" stroke={color} strokeWidth="1.8" strokeOpacity="0.45" />
          <text
            x="62"
            y="108"
            fontSize="44"
            fontWeight="800"
            textAnchor="middle"
            fill={color}
            opacity="0.92"
            fontFamily="'Be Vietnam Pro', system-ui, sans-serif"
          >
            {label}
          </text>
          <g transform="translate(50 57) scale(0.24)">
            <SuitShape suit={s} fill={color} />
          </g>
        </g>
      ) : (
        <g transform="translate(36 60) scale(0.56)">
          <SuitShape suit={s} fill={color} />
        </g>
      )}

      {/* Viền vàng nhẹ ở góc dưới-phải cho lá 2 (Heo) giúp dễ nhận diện */}
      {isTwoCard && <circle cx="85" cy="124" r="5" fill="#f59e0b" opacity="0.85" />}

      {dim && <rect x="1.5" y="1.5" width="97" height="137" rx="10" fill="#0f172a" opacity="0.28" />}
    </svg>
  );
});

/** Mặt lưng lá bài (hoa văn nguyên bản, ID duy nhất mỗi bản sao). */
export const CardBack = memo(function CardBack({ className }: { className?: string }) {
  const pid = `bp-${useId().replace(/:/g, '')}`;
  return (
    <svg
      viewBox="0 0 100 140"
      className={className}
      style={{ display: 'block', width: '100%', height: '100%', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.4))' }}
    >
      <defs>
        <pattern id={pid} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="14" height="14" fill="#8c1c2b" />
          <rect x="0" y="0" width="7" height="7" fill="#a8283a" />
          <circle cx="10.5" cy="10.5" r="1.6" fill="#f5c542" opacity="0.65" />
        </pattern>
      </defs>
      <rect x="1.5" y="1.5" width="97" height="137" rx="10" fill="#fbfcfe" stroke="#94a3b8" strokeWidth="1.6" />
      <rect x="7" y="7" width="86" height="126" rx="7" fill={`url(#${pid})`} stroke="#f5c542" strokeWidth="2" />
      <circle cx="50" cy="70" r="17" fill="#6d1421" stroke="#f5c542" strokeWidth="2.5" />
      <path d="M50 58 L60 70 L50 82 L40 70 Z" fill="#f5c542" />
    </svg>
  );
});
