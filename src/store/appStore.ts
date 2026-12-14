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
  | 'rewards';

interface AppStore {
  screen: Screen;
  /** Tham số phụ cho màn hình (vd id ván để xem lại, mã bàn Live, mã phòng Online). */
  param: string | null;
  go: (screen: Screen, param?: string | null) => void;
}

export const useApp = create<AppStore>((set) => ({
  screen: 'landing',
  param: null,
  go: (screen, param = null) => set({ screen, param }),
}));
