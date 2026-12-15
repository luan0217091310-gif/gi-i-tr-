import { create } from 'zustand';
import type { LedgerEntry, PublicProfile } from '../../server/auth';
import {
  apiLogin,
  apiLogout,
  apiRegister,
  apiUpdateProfile,
  fetchBackendState,
  getStoredToken,
  setStoredToken,
} from '../api/client';
import { useLearning } from '../store/learningStore';
import { useSettings } from '../store/settingsStore';
import { useStats } from '../store/statsStore';
import { useWallet } from '../wallet/walletStore';

const GUEST_ID_KEY = 'huuluan:guestId';

function getOrCreateGuestId(): string {
  try {
    if (typeof localStorage === 'undefined') return `guest_${Math.random().toString(36).slice(2, 10)}`;
    let id = localStorage.getItem(GUEST_ID_KEY);
    if (!id) {
      id = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      localStorage.setItem(GUEST_ID_KEY, id);
    }
    return id;
  } catch {
    return `guest_${Math.random().toString(36).slice(2, 10)}`;
  }
}

interface AuthStore {
  user: PublicProfile | null;
  token: string | null;
  guestId: string;
  ledger: LedgerEntry[];
  loading: boolean;
  authModal: 'login' | 'register' | null;
  authNote: string | null;
  openAuth: (mode: 'login' | 'register') => void;
  closeAuth: () => void;
  hydrateFromServer: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (email: string, displayName: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (patch: { displayName?: string; avatarVariant?: number; avatarImage?: string | null }) => Promise<{ ok: boolean; error?: string }>;
  applyUserSnapshot: (u: PublicProfile | null) => void;
  /** Đồng bộ số dư trên giao diện khi chơi bàn tự chia / Tiến Lên máy lúc đang đăng nhập. */
  syncLocalBalance: (balance: number) => void;
  /** Dọn phiên đã hết hạn trên server (tránh kẹt lỗi 401 khi server khởi động lại). */
  clearStaleSession: () => void;
}

export const useAuth = create<AuthStore>((set, get) => ({
  user: null,
  token: getStoredToken(),
  guestId: getOrCreateGuestId(),
  ledger: [],
  loading: false,
  authModal: null,
  authNote: null,

  openAuth: (mode) => set({ authModal: mode }),
  closeAuth: () => set({ authModal: null }),

  applyUserSnapshot: (u) => {
    set({ user: u });
    if (u) {
      const w = useWallet.getState();
      if (w.balance !== u.balance && !w.session) {
        useWallet.getState().hydrate({
          version: 1,
          balance: u.balance,
          session: w.session,
          history: w.history,
          series: [...w.series.slice(-499), { t: Date.now(), balance: u.balance }],
          freeClaims: w.freeClaims,
        });
      }
    }
  },

  syncLocalBalance: (balance) => {
    const u = get().user;
    if (!u) return;
    const clean = Math.max(0, Math.floor(balance));
    if (u.balance !== clean) set({ user: { ...u, balance: clean } });
  },

  clearStaleSession: () => {
    setStoredToken(null);
    set({ token: null, user: null, ledger: [] });
  },

  hydrateFromServer: async () => {
    set({ loading: true });
    try {
      const remote = await fetchBackendState();
      if (!remote) return;
      if (remote.authenticated && remote.user) {
        set({ user: remote.user, ledger: remote.ledger ?? [] });
        useWallet.getState().hydrate(remote.wallet);
        if (remote.settings) useSettings.getState().hydrate(remote.settings);
        useStats.getState().hydrate(remote.tienLen.stats, remote.tienLen.records);
        useLearning.getState().hydrate(remote.learning);
      } else {
        // Phiên cũ hết hạn hoặc đã bị thu hồi -> dọn token
        if (get().token) {
          setStoredToken(null);
          set({ token: null, user: null, ledger: [] });
        }
        const localWallet = useWallet.getState();
        if (!localWallet.session && (remote.wallet.history.length > localWallet.history.length || (localWallet.balance === 1_000_000 && remote.wallet.balance !== 1_000_000))) {
          useWallet.getState().hydrate(remote.wallet);
        }
        if (remote.settings) useSettings.getState().hydrate(remote.settings);
        useStats.getState().hydrate(remote.tienLen.stats, remote.tienLen.records);
        useLearning.getState().hydrate(remote.learning);
      }
    } finally {
      set({ loading: false });
    }
  },

  login: async (email, password) => {
    const res = await apiLogin(email, password);
    if (!res.ok || !res.data) return { ok: false, error: res.error ?? 'Đăng nhập thất bại.' };
    setStoredToken(res.data.token);
    set({ token: res.data.token, user: res.data.user, authModal: null });
    await get().hydrateFromServer();
    return { ok: true };
  },

  register: async (email, displayName, password) => {
    const res = await apiRegister(email, displayName, password);
    if (!res.ok || !res.data) return { ok: false, error: res.error ?? 'Đăng ký thất bại.' };
    setStoredToken(res.data.token);
    set({ token: res.data.token, user: res.data.user, authModal: null, authNote: res.data.emailVerificationNote });
    await get().hydrateFromServer();
    return { ok: true };
  },

  logout: async () => {
    await apiLogout();
    setStoredToken(null);
    set({ token: null, user: null, ledger: [], authNote: null });
    await get().hydrateFromServer();
  },

  updateProfile: async (patch) => {
    const res = await apiUpdateProfile(patch);
    if (!res.ok || !res.data) return { ok: false, error: res.error ?? 'Không cập nhật được hồ sơ.' };
    set({ user: res.data.user });
    return { ok: true };
  },
}));
