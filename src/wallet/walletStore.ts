import { create } from 'zustand';
import {
  apiWalletAddGold,
  apiWalletBuyIn,
  apiWalletLeave,
  apiWalletSetTableGold,
  getStoredToken,
  syncWalletToBackend,
} from '../api/client';
import { KEYS, loadJSON, saveJSON } from '../store/storage';
import type { GameId } from './wallet.config';
import {
  type SessionRecord,
  type TableSession,
  type WalletState,
  addToTable,
  adjustBalance,
  buyIn,
  claimFree,
  leaveTable,
  sanitizeWallet,
  setTableGold,
} from './walletLogic';

interface WalletStore extends WalletState {
  /** Phiên vừa kết thúc (để hiện bảng tổng kết). */
  lastRecord: SessionRecord | null;
  buyIn: (game: GameId, amount: number, minimum: number, options?: TableSession['options']) => void;
  addToTable: (amount: number) => void;
  setTableGold: (gold: number, games?: number) => void;
  leave: (note?: string) => SessionRecord | null;
  claimFree: () => void;
  /** Cộng/trừ trực tiếp ví ảo (bàn Live chế độ khách). */
  adjustBalance: (delta: number) => void;
  dismissSummary: () => void;
  hydrate: (w: WalletState) => void;
}

function snapshot(s: WalletState): WalletState {
  return { version: 1, balance: s.balance, session: s.session, history: s.history, series: s.series, freeClaims: s.freeClaims };
}

function persist(s: WalletState, sync = true): void {
  const snap = snapshot(s);
  saveJSON(KEYS.wallet, snap);
  if (sync) syncWalletToBackend(snap);
}

const initial = sanitizeWallet(loadJSON<unknown>(KEYS.wallet, null));
persist(initial, false);

/** Ví vàng ảo dùng chung; mọi thay đổi ghi ngay vào localStorage (bọc try/catch). */
export const useWallet = create<WalletStore>((set, get) => {
  const commit = (w: WalletState) => {
    set(snapshot(w));
    persist(w);
  };
  return {
    ...initial,
    lastRecord: null,
    buyIn: (game, amount, minimum, options) => {
      commit(buyIn(snapshot(get()), game, amount, minimum, options));
      if (getStoredToken()) void apiWalletBuyIn(game, amount, minimum, options);
    },
    addToTable: (amount) => {
      commit(addToTable(snapshot(get()), amount));
      if (getStoredToken()) void apiWalletAddGold(amount);
    },
    setTableGold: (gold, games) => {
      const cur = get().session;
      if (!cur || (cur.tableGold === Math.round(gold) && (games === undefined || games === cur.games))) return;
      commit(setTableGold(snapshot(get()), gold, games));
      if (getStoredToken()) void apiWalletSetTableGold(gold, games);
    },
    leave: (note) => {
      const { wallet, record } = leaveTable(snapshot(get()), Date.now(), note);
      commit(wallet);
      set({ lastRecord: record });
      if (getStoredToken()) void apiWalletLeave(note);
      return record;
    },
    claimFree: () => commit(claimFree(snapshot(get()))),
    adjustBalance: (delta) => commit(adjustBalance(snapshot(get()), delta)),
    dismissSummary: () => set({ lastRecord: null }),
    hydrate: (w) => {
      const clean = sanitizeWallet(w);
      set(snapshot(clean));
      persist(clean, false);
    },
  };
});
