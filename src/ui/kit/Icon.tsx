import { type SVGProps, useId } from 'react';

/** Bộ biểu tượng nét 1.75px vẽ tay (không dùng emoji). */
export type IconName =
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'arrowUp'
  | 'back'
  | 'close'
  | 'menu'
  | 'more'
  | 'plus'
  | 'minus'
  | 'check'
  | 'info'
  | 'help'
  | 'settings'
  | 'sound'
  | 'mute'
  | 'music'
  | 'wallet'
  | 'gift'
  | 'trophy'
  | 'user'
  | 'book'
  | 'puzzle'
  | 'cards'
  | 'dice'
  | 'chart'
  | 'logout'
  | 'undo'
  | 'refresh'
  | 'eye'
  | 'eyeOff'
  | 'copy'
  | 'send'
  | 'lightbulb'
  | 'history'
  | 'play'
  | 'lock'
  | 'users'
  | 'chevronRight'
  | 'chevronDown'
  | 'expand'
  | 'clock'
  | 'coin'
  | 'upload';

const PATHS: Record<IconName, string> = {
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z',
  monitor: 'M3 5h18v11H3zM8 20h8M12 16v4',
  arrowUp: 'M12 19V5M5 12l7-7 7 7',
  back: 'M15 18l-6-6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  info: 'M12 17v-6M12 7.5h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  help: 'M9.2 9.3a3 3 0 115.6 1.4c-.8 1-2.3 1.4-2.8 2.8V14M12 17.5h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  settings:
    'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z',
  sound: 'M11 5L6 9H3v6h3l5 4V5zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13',
  mute: 'M11 5L6 9H3v6h3l5 4V5zM22 9l-6 6M16 9l6 6',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z',
  wallet: 'M20 7H5a2 2 0 010-4h13v4M3 5v14a2 2 0 002 2h15V7M16 14h.01',
  gift: 'M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 110-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 100-5C13 2 12 7 12 7z',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3',
  user: 'M20 21a8 8 0 00-16 0M12 13a5 5 0 100-10 5 5 0 000 10z',
  book: 'M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14zM4 19.5A2.5 2.5 0 006.5 22H20v-5',
  puzzle:
    'M19.4 15.6a2 2 0 10-2.4-2.4l-.1.1V9h-4.3l.1-.1A2 2 0 1010.3 6.5l.1.1H6v4.3l-.1-.1a2 2 0 10-2.4 2.4l.1-.1H6V18h4.3l-.1.1a2 2 0 102.4 2.4l-.1-.1H17v-4.8l.1.1z',
  cards: 'M8 4h9a2 2 0 012 2v13a2 2 0 01-2 2H8a2 2 0 01-2-2V6a2 2 0 012-2zM6 7.5L3.6 8.3a2 2 0 00-1.3 2.5l3 9',
  dice: 'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zM8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  logout: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9',
  undo: 'M3 7v6h6M3 13a9 9 0 103-6.7L3 9',
  refresh: 'M21 12a9 9 0 11-2.6-6.4L21 8M21 3v5h-5',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A9.8 9.8 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.3 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 005.4-1.6M9.9 9.9a3 3 0 004.2 4.2',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z',
  lightbulb: 'M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7V16h8v-1.3A7 7 0 0012 2z',
  history: 'M3 12a9 9 0 103-6.7L3 8M3 3v5h5M12 7v5l3 2',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3',
  play: 'M7 4.5v15l12-7.5-12-7.5z',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4',
  users: 'M17 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9.5 11a4 4 0 100-8 4 4 0 000 8zM22 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8',
  chevronRight: 'M9 6l6 6-6 6',
  chevronDown: 'M6 9l6 6 6-6',
  expand: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7',
  clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  coin: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16.5a4.5 4.5 0 100-9 4.5 4.5 0 000 9z',
};

export function Icon({ name, size = 20, strokeWidth = 1.75, ...rest }: { name: IconName; size?: number | string; strokeWidth?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'more' ? 3 : strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Đồng vàng ảo: đĩa vàng quỳ có vành — dấu hiệu duy nhất của tiền trong toàn app. */
export function CoinMark({ size = 16, spin }: { size?: number; spin?: boolean }) {
  // Đồng xu vàng có gờ: mặt chuyển sắc, viền nổi, vòng trong khắc chìm, một vệt bóng nhỏ.
  const id = `xu${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" focusable="false" className={spin ? 'xu-lap-lanh' : undefined}>
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#f7d98e" />
          <stop offset="0.55" stopColor="#d8a648" />
          <stop offset="1" stopColor="#a87a2a" />
        </radialGradient>
      </defs>
      <circle cx="10" cy="10.6" r="9" fill="#7a5418" />
      <circle cx="10" cy="10" r="9" fill={`url(#${id})`} />
      <circle cx="10" cy="10" r="6.3" fill="none" stroke="#8a6420" strokeWidth="1.3" strokeOpacity="0.75" />
      <circle cx="10" cy="10" r="8.4" fill="none" stroke="#fbe7b4" strokeWidth="0.8" strokeOpacity="0.7" />
      <path d="M5.2 6.6a6.2 6.2 0 014.4-2.3" fill="none" stroke="#fff6dc" strokeWidth="1.1" strokeLinecap="round" strokeOpacity="0.85" />
    </svg>
  );
}
