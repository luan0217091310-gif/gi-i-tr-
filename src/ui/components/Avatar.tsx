import { memo } from 'react';

/** Avatar nguyên bản vẽ bằng SVG, biến thể theo chỉ số. */
const BG = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed', '#0891b2', '#dc2626', '#65a30d'];
const SKIN = ['#f6d1b1', '#e9b48a', '#c98b62', '#f1c9a5'];
const HAIR = ['#1f1308', '#3b2414', '#6b4423', '#111', '#8a8a8a', '#4b2e83'];

export const Avatar = memo(function Avatar({ variant, human = false }: { variant: number; human?: boolean }) {
  const bg = human ? '#f5c542' : BG[variant % BG.length];
  const skin = SKIN[(variant * 3) % SKIN.length];
  const hair = HAIR[(variant * 5 + 1) % HAIR.length];
  const style = variant % 4;
  const glasses = variant % 3 === 2;
  return (
    <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', display: 'block' }}>
      <defs>
        <radialGradient id={`avbg${variant}${human ? 'h' : ''}`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor={bg} stopOpacity="1" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="49" fill={`url(#avbg${variant}${human ? 'h' : ''})`} />
      <circle cx="50" cy="50" r="49" fill={bg} opacity="0.55" />
      {/* vai áo */}
      <path d="M18 100 C20 78 34 70 50 70 C66 70 80 78 82 100 Z" fill={human ? '#0e5a3a' : '#1e293b'} />
      {/* mặt */}
      <ellipse cx="50" cy="48" rx="21" ry="24" fill={skin} />
      {/* tóc */}
      {style === 0 && <path d="M28 44 C27 24 40 17 51 17 C64 17 74 25 72 44 C68 33 60 29 50 30 C40 30 32 34 28 44 Z" fill={hair} />}
      {style === 1 && (
        <path d="M27 50 C24 25 38 15 52 16 C68 17 78 30 73 56 C71 42 66 33 58 30 C50 36 38 37 30 36 C29 40 28 45 27 50 Z" fill={hair} />
      )}
      {style === 2 && <path d="M29 40 C32 22 44 18 52 18 C64 18 72 26 71 40 L68 36 L62 32 L56 35 L50 31 L44 35 L38 32 L32 36 Z" fill={hair} />}
      {style === 3 && (
        <g fill={hair}>
          <path d="M27 46 C26 26 39 17 51 17 C65 17 75 27 73 46 C69 36 61 30 50 30 C40 30 31 36 27 46 Z" />
          <path d="M27 46 C24 58 25 70 31 76 L33 52 Z" />
          <path d="M73 46 C76 58 75 70 69 76 L67 52 Z" />
        </g>
      )}
      {/* mắt */}
      <circle cx="42" cy="49" r="2.6" fill="#1b1b1b" />
      <circle cx="58" cy="49" r="2.6" fill="#1b1b1b" />
      {glasses && (
        <g fill="none" stroke="#1b1b1b" strokeWidth="1.8">
          <circle cx="42" cy="49" r="6" />
          <circle cx="58" cy="49" r="6" />
          <path d="M48 49 L52 49" />
        </g>
      )}
      {/* má + miệng */}
      <circle cx="37" cy="57" r="3.2" fill="#f08a8a" opacity="0.45" />
      <circle cx="63" cy="57" r="3.2" fill="#f08a8a" opacity="0.45" />
      <path d="M43 60 Q50 66 57 60" stroke="#7a2e2e" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  );
});
