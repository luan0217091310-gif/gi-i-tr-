import { flushSync } from 'react-dom';
import { create } from 'zustand';

export type Screen =
  | 'landing'
  | 'lobby'
  | 'tienlen'
  | 'tienlen-rooms'
  | 'tienlen-online'
  | 'baccarat'
  | 'baccarat-rooms'
  | 'baccarat-live'
  | 'taixiu-rooms'
  | 'taixiu-live'
  | 'wallet'
  | 'stats'
  | 'settings'
  | 'lessons'
  | 'puzzles'
  | 'review'
  | 'profile'
  | 'leaderboard'
  | 'rewards'
  | 'notfound';

const SCREENS: readonly Screen[] = [
  'landing',
  'lobby',
  'tienlen',
  'tienlen-rooms',
  'tienlen-online',
  'baccarat',
  'baccarat-rooms',
  'baccarat-live',
  'taixiu-rooms',
  'taixiu-live',
  'wallet',
  'stats',
  'settings',
  'lessons',
  'puzzles',
  'review',
  'profile',
  'leaderboard',
  'rewards',
];

/** Bàn tự chơi giữ vàng ở phiên trên máy: không mở thẳng bằng đường dẫn, phải vào từ sảnh. */
const SESSION_SCREENS: readonly Screen[] = ['tienlen', 'baccarat'];

export interface Route {
  screen: Screen;
  param: string | null;
}

export function routeToHash({ screen, param }: Route): string {
  if (screen === 'landing') return '#/';
  return `#/${screen}${param ? `/${encodeURIComponent(param)}` : ''}`;
}

/** "#/baccarat-live/bac-hall" → { screen, param }. Đường dẫn lạ → trang 404. */
export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  if (!clean) return { screen: 'landing', param: null };
  const [head, ...rest] = clean.split('/');
  const screen = SCREENS.find((s) => s === head);
  if (!screen) return { screen: 'notfound', param: null };
  if (SESSION_SCREENS.includes(screen)) return { screen: 'lobby', param: null };
  const param = rest.length ? decodeURIComponent(rest.join('/')) : null;
  return { screen, param };
}

type BackGuard = () => void;
let backGuard: BackGuard | null = null;

/** Màn bàn tự chơi đăng ký hàm này: người chơi bấm Back của trình duyệt thì trang đứng yên và hàm được gọi (vd mở hộp xác nhận rời bàn). */
export function setBackGuard(fn: BackGuard | null): void {
  backGuard = fn;
}

function reducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';
}

/** Đổi màn có hiệu ứng View Transitions khi trình duyệt hỗ trợ; không thì đổi ngay. */
function transition(update: () => void): void {
  const doc = typeof document !== 'undefined' ? (document as Document & { startViewTransition?: (cb: () => void) => unknown }) : null;
  if (!doc?.startViewTransition || reducedMotion()) {
    update();
    return;
  }
  doc.startViewTransition(() => flushSync(update));
}

interface AppStore extends Route {
  go: (screen: Screen, param?: string | null) => void;
}

const initial: Route = typeof location !== 'undefined' ? parseHash(location.hash) : { screen: 'landing', param: null };

export const useApp = create<AppStore>((set, get) => ({
  ...initial,
  go: (screen, param = null) => {
    const cur = get();
    if (cur.screen === screen && cur.param === param) return;
    const next: Route = { screen, param };
    if (typeof history !== 'undefined') {
      // Rời bàn tự chơi thì thay mục lịch sử của bàn, để Back không quay về một bàn đã đóng.
      const hash = routeToHash(next);
      if (SESSION_SCREENS.includes(cur.screen)) history.replaceState(next, '', hash);
      else history.pushState(next, '', hash);
    }
    transition(() => set(next));
  },
}));

/** Gắn một lần khi khởi động: nút Back/Forward của trình duyệt và sửa hash bằng tay. */
export function initRouter(): void {
  if (typeof window === 'undefined') return;
  const { screen, param } = useApp.getState();
  history.replaceState({ screen, param }, '', routeToHash({ screen, param }));
  window.addEventListener('popstate', () => {
    const cur = useApp.getState();
    if (SESSION_SCREENS.includes(cur.screen)) {
      // Vàng đang nằm trên bàn: không bao giờ rời bàn bằng nút Back. Đứng yên, màn bàn mở hộp xác nhận rời bàn.
      history.pushState({ screen: cur.screen, param: cur.param }, '', routeToHash(cur));
      backGuard?.();
      return;
    }
    const target = parseHash(location.hash);
    if (target.screen === cur.screen && target.param === cur.param) return;
    transition(() => useApp.setState(target));
  });
}
