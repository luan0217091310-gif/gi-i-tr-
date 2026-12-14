import { create } from 'zustand';
import { syncBaccaratCoupLog } from '../api/client';
import { playSfx, vibrate } from '../audio/sound';
import { useLearning } from '../store/learningStore';
import { KEYS, loadJSON, removeKey, saveJSON } from '../store/storage';
import { type BacSpeed, useSettings } from '../store/settingsStore';
import { useWallet } from '../wallet/walletStore';
import { BACCARAT_CONFIG, type BetType, type TableType } from './engine/baccarat.config';
import { bCardLabel } from './engine/cards';
import { type RandomSource, cryptoRandom } from './engine/shoe';
import {
  type BacTable,
  type CoupRecord,
  addGold,
  clearBets,
  createTable,
  deal,
  doubleBets,
  maybeNewShoe,
  placeChip,
  rebet,
  recover,
  settle,
  undoBet,
} from './tableLogic';

export type BacPhase = 'betting' | 'dealing' | 'result';

/** Thời gian (ms) giữa các lá theo tốc độ chia. */
export const DEAL_DELAY: Record<BacSpeed, number> = { suspense: 1100, normal: 600, fast: 260, instant: 0 };
export const RESULT_HOLD: Record<BacSpeed, number> = { suspense: 2600, normal: 2000, fast: 1300, instant: 600 };

interface BacStore {
  sessionId: string | null;
  table: BacTable | null;
  chip: number;
  phase: BacPhase;
  /** Số lá đã lật trong ván đang chia. */
  revealed: number;
  /** Đang chờ người chơi nặn lá thứ `revealed`. */
  squeezeWaiting: boolean;
  countdown: number | null;
  toast: { text: string; key: number } | null;
  win: { amount: number; key: number } | null;
  /** Ván đang xem lại trong lịch sử. */
  viewing: CoupRecord | null;
  /** Hỏi Cái / Hỏi Con. */
  ask: 'B' | 'P' | null;
  epoch: number;

  open: (tableType: TableType, gold: number, sessionId: string | null) => void;
  close: () => void;
  setChip: (v: number) => void;
  place: (bet: BetType, amount?: number, silent?: boolean) => boolean;
  undo: () => void;
  clear: () => void;
  rebet: () => void;
  double: () => void;
  dealNow: () => void;
  /** Bỏ qua hoạt hình, lật hết ngay. */
  revealAll: () => void;
  /** Hoàn tất nặn lá hiện tại. */
  squeezeReveal: () => void;
  addGold: (amount: number) => void;
  showToast: (t: string) => void;
  setViewing: (r: CoupRecord | null) => void;
  setAsk: (a: 'B' | 'P' | null) => void;
  canAddGold: () => boolean;
  syncCountdown: () => void;
  /** Khôi phục bàn đã lưu. */
  restore: (sessionId: string) => boolean;
}

let timer: ReturnType<typeof setTimeout> | null = null;
let countdownTimer: ReturnType<typeof setInterval> | null = null;
let rnd: RandomSource | null = null;
const rng = (): RandomSource => {
  if (!rnd) rnd = cryptoRandom();
  return rnd;
};

function clearTimers() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = null;
}

/**
 * Vàng thực trên bàn để ghi vào ví: kết quả ván đã định ngay khi chia, nên cộng luôn khoản sẽ trả
 * (ván đang lật dở). Cược chưa chia vẫn nằm trong tableGold. Nhờ vậy nếu khôi phục thất bại, ví vẫn đúng.
 */
export function shoeOpenedText(t: BacTable): string {
  return `Shoe mới số ${t.shoe.number}: lật ${bCardLabel(t.shoe.burnCard)} → đốt ${t.shoe.burnCount} lá. Bảng cầu được làm mới.`;
}

export function trueTableGold(t: BacTable): number {
  return t.tableGold + (t.pending && !t.pending.paid ? t.pending.record.settlement.totalReturned : 0);
}

interface BacSnapshot {
  sessionId: string;
  table: BacTable;
}

export const useBaccarat = create<BacStore>((set, get) => {
  const setTable = (t: BacTable) => set({ table: t });

  const persist = () => {
    const { sessionId, table } = get();
    if (!sessionId || !table) return;
    saveJSON(KEYS.bacSession, { sessionId, table } satisfies BacSnapshot);
    const w = useWallet.getState();
    if (w.session && w.session.game === 'baccarat' && w.session.id === sessionId) {
      w.setTableGold(trueTableGold(table), table.coupsPlayed);
    }
  };

  const startLiveCountdown = () => {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = null;
    if (!useSettings.getState().bacLive || get().phase !== 'betting' || !get().table) {
      set({ countdown: null });
      return;
    }
    set({ countdown: BACCARAT_CONFIG.liveCountdownSec });
    countdownTimer = setInterval(() => {
      const c = get().countdown;
      if (c === null) return;
      if (c <= 1) {
        if (countdownTimer) clearInterval(countdownTimer);
        countdownTimer = null;
        set({ countdown: null });
        get().dealNow();
      } else set({ countdown: c - 1 });
    }, 1000);
  };

  const finishResultHold = () => {
    clearTimers();
    const cur = get().table;
    if (!cur) return;
    const next = maybeNewShoe(cur, rng());
    if (next !== cur) {
      setTable(next);
      get().showToast(shoeOpenedText(next));
      persist();
    }
    if (get().phase !== 'betting') set({ phase: 'betting' });
    startLiveCountdown();
  };

  const finishCoup = () => {
    const t = get().table;
    if (!t || !t.pending || t.pending.paid) return;
    const settled = settle(t);
    const net = t.pending.record.settlement.net;
    setTable(settled);
    let nextChip = get().chip;
    if (nextChip > settled.tableGold) {
      const affordable = BACCARAT_CONFIG.chips.filter((c) => c <= settled.tableGold);
      if (affordable.length) nextChip = affordable[affordable.length - 1];
    }
    set({
      phase: 'result',
      chip: nextChip,
      squeezeWaiting: false,
      revealed: t.pending.record.coup.cardsDealt,
      win: t.pending.record.settlement.totalStake > 0 ? { amount: net, key: Date.now() } : null,
    });
    if (t.pending.record.settlement.totalStake > 0) {
      if (net > 0) {
        playSfx('win');
        vibrate([30, 40, 60]);
      } else if (net < 0) {
        playSfx('lose');
      }
    }
    persist();
    syncBaccaratCoupLog({
      winner: t.pending.record.coup.winner,
      playerTotal: t.pending.record.coup.playerTotal,
      bankerTotal: t.pending.record.coup.bankerTotal,
      natural: t.pending.record.coup.natural,
      net,
      tableType: t.tableType,
    });
    if (useSettings.getState().bacExplain) {
      useLearning.getState().recordBaccaratStudy();
    }
    const speed = useSettings.getState().bacSpeed;
    const epoch = get().epoch;
    timer = setTimeout(() => {
      if (get().epoch !== epoch) return;
      finishResultHold();
    }, RESULT_HOLD[speed]);
  };

  const shouldSqueeze = (r: number) => {
    const s = useSettings.getState();
    return s.bacSqueeze && s.bacSpeed !== 'instant' && !s.reducedMotion && r >= 4;
  };

  const revealStep = () => {
    const t = get().table;
    if (!t?.pending || t.pending.paid) return;
    const total = t.pending.record.coup.cardsDealt;
    const r = get().revealed + 1;
    playSfx('deal');
    if (shouldSqueeze(r)) {
      set({ revealed: r, squeezeWaiting: true });
      return;
    }
    set({ revealed: r, squeezeWaiting: false });
    const speed = useSettings.getState().bacSpeed;
    const epoch = get().epoch;
    if (r >= total) {
      if (speed === 'instant' || useSettings.getState().reducedMotion) {
        finishCoup();
      } else {
        // Chờ lá cuối cùng (kể cả lá thứ 3) lật xong 720ms mới hiện kết quả thắng/thua
        timer = setTimeout(() => {
          if (get().epoch === epoch) finishCoup();
        }, 760);
      }
      return;
    }
    const extra = r >= 4 ? DEAL_DELAY[speed] * 0.6 : 0;
    timer = setTimeout(() => {
      if (get().epoch === epoch) revealStep();
    }, DEAL_DELAY[speed] + extra);
  };

  return {
    sessionId: null,
    table: null,
    chip: BACCARAT_CONFIG.chips[0],
    phase: 'betting',
    revealed: 0,
    squeezeWaiting: false,
    countdown: null,
    toast: null,
    win: null,
    viewing: null,
    ask: null,
    epoch: 0,

    open: (tableType, gold, sessionId) => {
      clearTimers();
      set({ sessionId, table: createTable(tableType, gold, rng()), phase: 'betting', revealed: 0, squeezeWaiting: false, win: null, epoch: get().epoch + 1, viewing: null, ask: null });
      persist();
      startLiveCountdown();
    },
    close: () => {
      clearTimers();
      set({ sessionId: null, table: null, phase: 'betting', revealed: 0, squeezeWaiting: false, countdown: null, epoch: get().epoch + 1 });
      removeKey(KEYS.bacSession);
    },
    setChip: (v) => set({ chip: v }),
    place: (bet, amount, silent = false) => {
      if (get().phase === 'dealing') return false;
      if (get().phase === 'result') finishResultHold();
      const t = get().table;
      if (!t) return false;
      try {
        setTable(placeChip(t, bet, amount ?? get().chip));
        if (!silent) playSfx('chip');
        persist();
        return true;
      } catch (e) {
        get().showToast(e instanceof Error ? e.message : 'Không đặt được');
        return false;
      }
    },
    undo: () => {
      const t = get().table;
      if (t && get().phase !== 'dealing') {
        setTable(undoBet(t));
        playSfx('select');
        persist();
      }
    },
    clear: () => {
      const t = get().table;
      if (t && get().phase !== 'dealing') {
        setTable(clearBets(t));
        playSfx('select');
        persist();
      }
    },
    rebet: () => {
      if (get().phase === 'dealing') return;
      if (get().phase === 'result') finishResultHold();
      const t = get().table;
      if (!t) return;
      try {
        setTable(rebet(t));
        playSfx('chip');
        persist();
      } catch (e) {
        get().showToast(e instanceof Error ? e.message : 'Không cược lại được');
      }
    },
    double: () => {
      if (get().phase === 'dealing') return;
      if (get().phase === 'result') finishResultHold();
      const t = get().table;
      if (!t) return;
      try {
        setTable(doubleBets(t));
        playSfx('chip');
        persist();
      } catch (e) {
        get().showToast(e instanceof Error ? e.message : 'Không gấp đôi được');
      }
    },
    dealNow: () => {
      let t = get().table;
      if (!t || get().phase === 'dealing') return;
      clearTimers();
      const fresh = maybeNewShoe(t, rng());
      if (fresh !== t) {
        t = fresh;
        get().showToast(shoeOpenedText(fresh));
      }
      let next: BacTable;
      try {
        next = deal(t);
      } catch (e) {
        get().showToast(e instanceof Error ? e.message : 'Không chia được');
        return;
      }
      set({ table: next, phase: 'dealing', revealed: 0, squeezeWaiting: false, win: null, countdown: null, ask: null });
      persist();
      const speed = useSettings.getState().bacSpeed;
      if (speed === 'instant') {
        finishCoup();
        return;
      }
      const epoch = get().epoch;
      timer = setTimeout(() => {
        if (get().epoch === epoch) revealStep();
      }, 250);
    },
    revealAll: () => {
      if (get().phase !== 'dealing') return;
      clearTimers();
      finishCoup();
    },
    squeezeReveal: () => {
      const t = get().table;
      if (get().phase !== 'dealing' || !get().squeezeWaiting || !t?.pending) return;
      set({ squeezeWaiting: false });
      playSfx('deal');
      const total = t.pending.record.coup.cardsDealt;
      const epoch = get().epoch;
      const delay = Math.max(250, DEAL_DELAY[useSettings.getState().bacSpeed] * 0.6);
      timer = setTimeout(() => {
        if (get().epoch !== epoch) return;
        if (get().revealed >= total) finishCoup();
        else revealStep();
      }, delay);
    },
    addGold: (amount) => {
      const t = get().table;
      if (!t) return;
      setTable(addGold(t, amount));
      persist();
    },
    showToast: (text) => set({ toast: { text, key: Date.now() } }),
    setViewing: (r) => set({ viewing: r }),
    setAsk: (a) => set({ ask: a }),
    canAddGold: () => get().phase !== 'dealing',
    syncCountdown: () => startLiveCountdown(),
    restore: (sessionId) => {
      const snap = loadJSON<BacSnapshot | null>(KEYS.bacSession, null);
      if (!snap || snap.sessionId !== sessionId || !snap.table || !Array.isArray(snap.table.shoe?.cards)) return false;
      try {
        const table = recover(snap.table, rng());
        set({ sessionId, table, phase: 'betting', revealed: 0, squeezeWaiting: false, win: null, epoch: get().epoch + 1, viewing: null, ask: null });
        persist();
        startLiveCountdown();
        return true;
      } catch {
        return false;
      }
    },
  };
});

/** Khi đổi cài đặt live → bắt đầu/dừng đếm ngược. */
useSettings.subscribe((s, prev) => {
  if (s.bacLive !== prev.bacLive) {
    useBaccarat.getState().syncCountdown();
  }
});
