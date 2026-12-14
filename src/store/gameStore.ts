import { create } from 'zustand';
import { aiDecide } from '../ai/client';
import { ctxFromState } from '../ai/context';
import { describeMove } from '../ai/explain';
import { analyzeHand } from '../ai/handAnalyzer';
import { MEDIUM_FEATURES, policyDecide } from '../ai/policy';
import type { BotLevel, BotProfile, Personality } from '../ai/types';
import { playSfx, vibrate } from '../audio/sound';
import { evaluateHumanMove } from '../coach/moveRating';
import { type Card, sortCards } from '../engine/cards';
import { comboName, enumerateCombos, isBomb, isTwos, parseCombo } from '../engine/combos';
import { applyMove, canIntercept, currentTop, newGame, timeoutMove, validateMove } from '../engine/game';
import { randomSeed } from '../engine/rng';
import { type EndMode, type PlayerCount, TIMING } from '../engine/rules.config';
import { forfeitPenalty, toCoins } from '../engine/scoring';
import type { CoinEvent, GameState, Move, PlayerId } from '../engine/types';
import { legalPlays, toPlayerView } from '../engine/view';
import { WALLET_CONFIG } from '../wallet/wallet.config';
import { useSettings } from './settingsStore';
import { type MoveEvaluation, accuracyFromEvals, useStats } from './statsStore';

export type SeatPos = 'bottom' | 'left' | 'top' | 'right';

export function seatPositions(n: number): SeatPos[] {
  if (n === 2) return ['bottom', 'top'];
  if (n === 3) return ['bottom', 'left', 'right'];
  return ['bottom', 'left', 'top', 'right'];
}

export const POS_LABEL: Record<SeatPos, string> = {
  bottom: 'Bạn',
  left: 'người bên trái',
  top: 'người ngồi trên',
  right: 'người bên phải',
};

export interface SeatInfo {
  id: PlayerId;
  name: string;
  avatar: number;
  isHuman: boolean;
  profile: BotProfile | null;
  gold: number;
}

export interface TableConfig {
  mode: 'quick' | 'practice';
  numPlayers: PlayerCount;
  botLevel: BotLevel;
  endMode: EndMode;
  /** Mức cược B (vàng). */
  bet: number;
}

export interface LogEntry {
  id: number;
  player: PlayerId;
  kind: 'play' | 'pass' | 'info' | 'chop' | 'trick' | 'end';
  text: string;
  reasons: string[];
  plan?: string;
  winRate?: number;
  cards?: Card[];
}

export interface CoinFlight {
  id: number;
  from: PlayerId;
  to: PlayerId;
  amount: number;
}

export interface EmojiFlight {
  id: number;
  from: PlayerId;
  to: PlayerId;
  emoji: string;
}

export interface Bubble {
  text: string;
  key: number;
}

export interface InterruptPrompt {
  cards: Card[];
  deadline: number;
}

interface UndoSnapshot {
  game: GameState;
  paidEvents: number;
  logLen: number;
  seatsGold: number[];
  moveReasons: Record<number, { reasons: string[]; plan?: string; winRate?: number }>;
  evaluations: MoveEvaluation[];
}

export const BOT_POOL: { name: string; personality: Personality; avatar: number }[] = [
  { name: 'Anh Ba', personality: 'balanced', avatar: 0 },
  { name: 'Cô Tư', personality: 'cautious', avatar: 1 },
  { name: 'Chú Sáu', personality: 'aggressive', avatar: 2 },
  { name: 'Bé Năm', personality: 'balanced', avatar: 3 },
  { name: 'Ông Bảy', personality: 'cautious', avatar: 4 },
  { name: 'Chị Hai', personality: 'aggressive', avatar: 5 },
  { name: 'Dì Út', personality: 'balanced', avatar: 6 },
  { name: 'Cậu Tám', personality: 'aggressive', avatar: 7 },
];

const EMOJI_REPLIES: Record<string, string[]> = {
  '🌹': ['Cảm ơn bạn nha!', 'Dễ thương quá!'],
  '❤️': ['Thả tim lại nè!', 'Ấm lòng ghê!'],
  '🍅': ['Ui da, né kịp!', 'Đánh căng quá nha!'],
  '👏': ['Quá khen rồi!', 'Hehe, cảm ơn!'],
  '🔥': ['Cháy lên!', 'Tới công chuyện!'],
};

/** Vàng ngẫu nhiên của máy: 200K → 5M. */
export function randomBotGold(): number {
  const { botGoldMin, botGoldMax } = WALLET_CONFIG.tienLen;
  return Math.round((botGoldMin + Math.random() * (botGoldMax - botGoldMin)) / 1000) * 1000;
}

/** Dữ liệu lưu để khôi phục bàn khi tải lại trang. */
export interface TLSnapshot {
  sessionId: string;
  config: TableConfig;
  seats: SeatInfo[];
  game: GameState | null;
  gamesPlayed: number;
  isFirstGame: boolean;
  prevWinner: PlayerId | null;
  paidEvents: number;
  log: LogEntry[];
}

export function takeSnapshot(s: TLStore): TLSnapshot | null {
  if (!s.config || !s.sessionId) return null;
  return {
    sessionId: s.sessionId,
    config: s.config,
    seats: s.seats,
    game: s.game,
    gamesPlayed: s.gamesPlayed,
    isFirstGame: s.isFirstGame,
    prevWinner: s.prevWinner,
    paidEvents: s.paidEvents,
    log: s.log.slice(-60),
  };
}

export function isValidSnapshot(x: unknown, sessionId: string): x is TLSnapshot {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<TLSnapshot>;
  return (
    s.sessionId === sessionId &&
    !!s.config &&
    Array.isArray(s.seats) &&
    s.seats.length === s.config.numPlayers &&
    typeof s.seats[0]?.gold === 'number' &&
    (s.game === null || (typeof s.game === 'object' && Array.isArray(s.game?.hands) && s.game.hands.length === s.seats.length))
  );
}

export function makeBotSeat(id: PlayerId, level: BotLevel, exclude: string[]): SeatInfo {
  const pool = BOT_POOL.filter((b) => !exclude.includes(b.name));
  const b = pool[Math.floor(Math.random() * pool.length)] ?? BOT_POOL[id % BOT_POOL.length];
  return { id, name: b.name, avatar: b.avatar, isHuman: false, profile: { level, personality: b.personality }, gold: randomBotGold() };
}

interface TLStore {
  config: TableConfig | null;
  seats: SeatInfo[];
  game: GameState | null;
  gamesPlayed: number;
  isFirstGame: boolean;
  prevWinner: PlayerId | null;
  selected: Card[];
  hinted: Card[];
  sortMode: 'rank' | 'combo';
  thinking: PlayerId | null;
  deadline: number | null;
  dealing: boolean;
  bubbles: Record<number, Bubble>;
  log: LogEntry[];
  paidEvents: number;
  flights: CoinFlight[];
  emojiFlights: EmojiFlight[];
  effect: { kind: 'chop' | 'instant' | 'win' | 'bao'; key: number; text?: string } | null;
  toast: { text: string; key: number } | null;
  showResult: boolean;
  interrupt: InterruptPrompt | null;
  undoStack: UndoSnapshot[];
  moveReasons: Record<number, { reasons: string[]; plan?: string; winRate?: number }>;
  evaluations: MoveEvaluation[];
  lastMoveRating: MoveEvaluation | null;
  lastRecordId: string | null;
  epoch: number;
  sessionId: string | null;

  openTable: (config: TableConfig, humanGold: number, sessionId?: string | null) => void;
  inProgress: () => boolean;
  forfeit: () => void;
  /** Tua nhanh phần còn lại của các máy sau khi bạn đã về (Nhất/Nhì/Cóng). */
  skipToResult: (autoNext?: boolean) => void;
  resume: () => void;
  startGame: (seed?: number, opts?: { isFirstGame?: boolean }) => void;
  replaySameGame: () => void;
  toggleCard: (c: Card) => void;
  setSelected: (cards: Card[]) => void;
  setHinted: (cards: Card[]) => void;
  clearSelection: () => void;
  smartSelect: (c: Card) => void;
  playSelected: () => void;
  pass: () => void;
  undoLastTurn: () => void;
  performInterrupt: () => void;
  dismissInterrupt: () => void;
  throwEmoji: (to: PlayerId, emoji: string) => void;
  recordEvaluation: (ev: MoveEvaluation) => void;
  cycleSort: () => void;
  closeResult: () => void;
  closeTable: () => void;
  showToast: (text: string) => void;
  addHumanGold: (amount: number) => void;
  setMode: (mode: 'quick' | 'practice') => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;
let dealTimer: ReturnType<typeof setTimeout> | null = null;
let interruptTimer: ReturnType<typeof setTimeout> | null = null;
/** Lưới an toàn: máy nghĩ quá giờ của lượt thì tự đánh/bỏ như người chơi hết giờ. */
let botFallback: ReturnType<typeof setTimeout> | null = null;
const bubbleTimers: Record<number, ReturnType<typeof setTimeout>> = {};
let logId = 1;
let flightId = 1;
let emojiId = 1;

function clearBubbleTimers() {
  for (const k of Object.keys(bubbleTimers)) {
    clearTimeout(bubbleTimers[Number(k)]);
    delete bubbleTimers[Number(k)];
  }
}

function clearTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (dealTimer) clearTimeout(dealTimer);
  dealTimer = null;
  if (interruptTimer) clearTimeout(interruptTimer);
  interruptTimer = null;
  if (botFallback) clearTimeout(botFallback);
  botFallback = null;
}

function findInterceptCards(g: GameState, player: PlayerId): Card[] | null {
  if (!g.rules.pairSeqInterrupt) return null;
  const candidates = enumerateCombos(g.hands[player])
    .filter((c) => c.type === 'pairSeq' && c.len >= 4 && canIntercept(g, player, c))
    .sort((a, b) => a.len - b.len || a.top - b.top);
  return candidates.length ? candidates[0].cards : null;
}

export const useTienLen = create<TLStore>((set, get) => {
  const names = () => get().seats.map((s) => (s.isHuman ? 'Bạn' : s.name));

  const pushLog = (e: Omit<LogEntry, 'id'>) => {
    set((st) => ({ log: [...st.log.slice(-199), { ...e, id: logId++ }] }));
  };

  const clearBubble = (p: PlayerId) => {
    if (bubbleTimers[p]) {
      clearTimeout(bubbleTimers[p]);
      delete bubbleTimers[p];
    }
    set((st) => {
      if (!(p in st.bubbles)) return st;
      const next = { ...st.bubbles };
      delete next[p];
      return { bubbles: next };
    });
  };

  const bubble = (p: PlayerId, text: string, ms = 1900) => {
    if (bubbleTimers[p]) clearTimeout(bubbleTimers[p]);
    const key = Date.now() + Math.random();
    set((st) => ({ bubbles: { ...st.bubbles, [p]: { text, key } } }));
    bubbleTimers[p] = setTimeout(() => {
      delete bubbleTimers[p];
      set((st) => {
        if (st.bubbles[p]?.key !== key) return st;
        const next = { ...st.bubbles };
        delete next[p];
        return { bubbles: next };
      });
    }, ms);
  };

  const settleNewEvents = (events: CoinEvent[], fromIndex: number) => {
    const bet = get().config?.bet ?? 1000;
    const fresh = events.slice(fromIndex);
    if (!fresh.length) return;
    const seats = get().seats.map((s) => ({ ...s }));
    const flights: CoinFlight[] = [];
    for (const e of fresh) {
      const amount = toCoins(e.amount, bet);
      seats[e.from].gold -= amount;
      seats[e.to].gold += amount;
      flights.push({ id: flightId++, from: e.from, to: e.to, amount });
    }
    set({ seats, flights: [...get().flights, ...flights].slice(-12) });
  };

  const finishGame = (g: GameState, recordStats = true) => {
    const r = g.result;
    if (!r) return;
    const bet = get().config?.bet ?? 1000;
    const seats = get().seats.map((s) => ({ ...s }));
    r.placeDelta.forEach((d, p) => {
      seats[p].gold += toCoins(d, bet);
    });
    const endEvents = r.events.slice(get().paidEvents);
    const flights: CoinFlight[] = [];
    for (const e of endEvents) {
      const amount = toCoins(e.amount, bet);
      seats[e.from].gold -= amount;
      seats[e.to].gold += amount;
      flights.push({ id: flightId++, from: e.from, to: e.to, amount });
    }
    const winner = r.ranking[0];
    if (winner === 0) {
      playSfx('win');
      vibrate([30, 40, 80]);
    } else {
      playSfx('lose');
    }

    let lastRecordId = get().lastRecordId;
    if (recordStats && get().config) {
      const recId = `${g.seed}-${Date.now().toString(36)}`;
      const evals = get().evaluations;
      useStats.getState().recordGame({
        id: recId,
        time: Date.now(),
        seed: g.seed,
        rules: g.rules,
        botLevel: get().config!.botLevel,
        names: names(),
        initialHands: g.initialHands,
        history: g.history,
        result: r,
        moveReasons: get().moveReasons,
        evaluations: evals,
        accuracy: accuracyFromEvals(evals),
      });
      lastRecordId = recId;
    }

    set({
      seats,
      flights: [...get().flights, ...flights].slice(-12),
      prevWinner: winner,
      isFirstGame: false,
      gamesPlayed: get().gamesPlayed + 1,
      thinking: null,
      deadline: null,
      interrupt: null,
      lastRecordId,
      effect: r.instantWin
        ? { kind: 'instant', key: Date.now(), text: r.instantWin.label }
        : winner === 0
          ? { kind: 'win', key: Date.now() }
          : get().effect,
    });
    pushLog({
      player: winner,
      kind: 'end',
      text: r.instantWin ? `${names()[winner]} tới trắng (${r.instantWin.label})!` : `${names()[winner]} về Nhất.`,
      reasons: [],
    });
    timer = setTimeout(() => set({ showResult: true }), r.instantWin ? 1800 : 1100);
  };

  const maybeInterruptWindow = (next: GameState, actor: PlayerId, comboCards: Card[]): boolean => {
    if (!next.rules.pairSeqInterrupt || next.phase !== 'playing') return false;
    const combo = parseCombo(comboCards);
    if (!combo || !(isTwos(combo) || isBomb(combo))) return false;

    const humanCards = actor !== 0 ? findInterceptCards(next, 0) : null;
    let botInterceptor: { player: PlayerId; cards: Card[] } | null = null;
    for (let p = 1; p < next.n; p++) {
      if (p === actor) continue;
      const cards = findInterceptCards(next, p);
      if (cards && get().seats[p]?.profile?.level !== 'novice') {
        botInterceptor = { player: p, cards };
        break;
      }
    }

    if (!humanCards && !botInterceptor) return false;
    const epoch = get().epoch;

    if (humanCards) {
      set({ interrupt: { cards: humanCards, deadline: Date.now() + TIMING.interruptWindowMs } });
      interruptTimer = setTimeout(() => {
        if (get().epoch !== epoch) return;
        set({ interrupt: null });
        if (botInterceptor) {
          apply(botInterceptor.player, { type: 'play', cards: botInterceptor.cards }, {
            reasons: ['Chặt chen ngang bằng 4 đôi thông dù đã bỏ lượt!'],
            chat: 'Chặt chen ngang!',
          });
        } else {
          drive();
        }
      }, TIMING.interruptWindowMs);
      return true;
    }

    if (botInterceptor) {
      interruptTimer = setTimeout(() => {
        if (get().epoch !== epoch) return;
        apply(botInterceptor.player, { type: 'play', cards: botInterceptor.cards }, {
          reasons: ['Chặt chen ngang bằng 4 đôi thông dù đã bỏ lượt!'],
          chat: 'Chặt chen ngang!',
        });
      }, 900);
      return true;
    }
    return false;
  };

  const apply = (p: PlayerId, move: Move, info: { reasons?: string[]; plan?: string; winRate?: number; chat?: string; auto?: boolean } = {}) => {
    const g = get().game;
    if (!g || g.phase !== 'playing') return;

    // Lưu trạng thái trước nước của người chơi để Đi lại (chế độ Luyện tập)
    if (p === 0 && get().config?.mode === 'practice') {
      const snap: UndoSnapshot = {
        game: g,
        paidEvents: get().paidEvents,
        logLen: get().log.length,
        seatsGold: get().seats.map((s) => s.gold),
        moveReasons: { ...get().moveReasons },
        evaluations: [...get().evaluations],
      };
      set({ undoStack: [...get().undoStack.slice(-19), snap] });
    }

    const shouldRate = p === 0 && !info.auto && get().config?.mode === 'practice' && useSettings.getState().rateMoves;
    const viewBefore = shouldRate ? toPlayerView(g, 0) : null;
    const rateEpoch = get().epoch;

    let next: GameState;
    try {
      next = applyMove(g, p, move, { auto: info.auto });
    } catch (e) {
      get().showToast(e instanceof Error ? e.message : 'Nước đi không hợp lệ');
      return;
    }

    if (shouldRate && viewBefore) {
      void evaluateHumanMove(viewBefore, move, g.moveCount, { names: names(), samples: 32, budgetMs: 360 })
        .then((ev) => {
          const st = get();
          if (st.config && (st.epoch === rateEpoch || st.epoch === rateEpoch + 1)) {
            st.recordEvaluation(ev);
          }
        })
        .catch(() => undefined);
    }

    const moveIdx = g.moveCount;
    const nextReasons = info.reasons?.length
      ? { ...get().moveReasons, [moveIdx]: { reasons: info.reasons, plan: info.plan, winRate: info.winRate } }
      : get().moveReasons;

    const nm = names();
    const combo = move.type === 'play' ? parseCombo(move.cards) : null;
    const chop = next.history.slice(g.history.length).some((h) => h.kind === 'play' && h.chop);
    pushLog({
      player: p,
      kind: move.type === 'pass' ? 'pass' : chop ? 'chop' : 'play',
      text: `${nm[p]} ${describeMove(move, combo)}${info.auto ? ' (hết giờ)' : ''}`,
      reasons: info.reasons ?? [],
      plan: info.plan,
      winRate: info.winRate,
      cards: move.type === 'play' ? move.cards : undefined,
    });
    if (move.type === 'pass') {
      bubble(p, 'Bỏ lượt', 1600);
      playSfx('pass');
    } else {
      if (info.chat) bubble(p, info.chat, 2000);
      else clearBubble(p);
      if (chop) {
        playSfx('chop');
        vibrate([45, 35, 70]);
        set({ effect: { kind: 'chop', key: Date.now() } });
      } else {
        playSfx('play');
      }
    }

    const prevEvents = g.coinEvents.length;
    set({
      game: next,
      selected: p === 0 ? [] : get().selected,
      hinted: p === 0 ? [] : get().hinted,
      thinking: null,
      deadline: null,
      interrupt: null,
      moveReasons: nextReasons,
    });
    settleNewEvents(next.coinEvents, prevEvents);
    set({ paidEvents: next.coinEvents.length });

    if (next.hands[p].length === 1 && g.hands[p].length > 1) {
      bubble(p, 'Báo!');
    }
    for (let i = g.history.length; i < next.history.length; i++) {
      const h = next.history[i];
      if (h.kind === 'trickWon') {
        clearBubbleTimers();
        set({ bubbles: {} });
        pushLog({ player: h.player, kind: 'trick', text: `${nm[h.player]} thắng vòng — ${nm[h.nextLeader]} dẫn vòng mới.`, reasons: [] });
      }
      if (h.kind === 'out') pushLog({ player: h.player, kind: 'info', text: `${nm[h.player]} hết bài (về thứ ${h.place}).`, reasons: [] });
      if (h.kind === 'cong') pushLog({ player: h.player, kind: 'info', text: `${nm[h.player]} bị Cóng!`, reasons: [] });
    }
    if (next.phase === 'ended') {
      finishGame(next);
      return;
    }
    if (move.type === 'play' && maybeInterruptWindow(next, p, move.cards)) return;
    drive();
  };

  const drive = () => {
    clearTimer();
    const { game, seats, config, epoch } = get();
    if (!game || game.phase !== 'playing' || !config) return;
    const p = game.turn;
    const settings = useSettings.getState();
    // Lượt nào cũng có đồng hồ (cả máy), để bàn luôn cho thấy đang tới ai và còn bao nhiêu giây.
    const secs = settings.turnSeconds > 0 ? settings.turnSeconds : TIMING.defaultTurnSeconds;
    set({ deadline: Date.now() + secs * 1000 });
    if (seats[p].isHuman) {
      const top = currentTop(game);
      if (settings.autoPass && top && legalPlays(game.hands[p], top.combo, null).length === 0) {
        timer = setTimeout(() => apply(p, { type: 'pass' }, { auto: false }), 700);
        return;
      }
      // Hết giờ: đang có bài trên bàn thì bỏ lượt; đi đầu vòng (không được bỏ) thì đánh lá nhỏ nhất.
      timer = setTimeout(() => {
        const g = get().game;
        if (!g || g.turn !== p || g.phase !== 'playing') return;
        apply(p, timeoutMove(g), { auto: true });
      }, secs * 1000);
      return;
    }
    const profile = seats[p].profile;
    if (!profile) return;
    set({ thinking: p });
    const [lo, hi] = TIMING.botThink[settings.botSpeed];
    const delay = lo + Math.random() * (hi - lo);
    const started = Date.now();
    const view = toPlayerView(game, p);
    const moveCount = game.moveCount;
    botFallback = setTimeout(() => {
      const g = get().game;
      if (get().epoch !== epoch || !g || g.moveCount !== moveCount || g.turn !== p || g.phase !== 'playing') return;
      apply(p, timeoutMove(g), { auto: true });
    }, secs * 1000);
    aiDecide(view, profile, { names: names(), budgetMs: Math.min(800, Math.max(400, delay - 150)) })
      .then((d) => {
        const wait = Math.max(0, delay - (Date.now() - started));
        timer = setTimeout(() => {
          const g = get().game;
          if (get().epoch !== epoch || !g || g.moveCount !== moveCount || g.turn !== p) return;
          apply(p, d.move, { reasons: d.reasons, plan: d.plan, winRate: d.winRate, chat: d.chat });
        }, wait);
      })
      .catch(() => {
        const g = get().game;
        if (get().epoch !== epoch || !g || g.moveCount !== moveCount) return;
        apply(p, timeoutMove(g), { auto: true });
      });
  };

  return {
    config: null,
    seats: [],
    game: null,
    gamesPlayed: 0,
    isFirstGame: true,
    prevWinner: null,
    selected: [],
    hinted: [],
    sortMode: 'rank',
    thinking: null,
    deadline: null,
    dealing: false,
    bubbles: {},
    log: [],
    paidEvents: 0,
    flights: [],
    emojiFlights: [],
    effect: null,
    toast: null,
    showResult: false,
    interrupt: null,
    undoStack: [],
    moveReasons: {},
    evaluations: [],
    lastMoveRating: null,
    lastRecordId: null,
    epoch: 0,
    sessionId: null,

    inProgress: () => {
      const g = get().game;
      return !!g && g.phase === 'playing';
    },

    forfeit: () => {
      clearTimer();
      const g = get().game;
      if (!g || g.phase !== 'playing') return;
      const pen = forfeitPenalty(g, 0);
      if (pen) {
        const bet = get().config?.bet ?? 1000;
        const amount = toCoins(pen.amount, bet);
        const seats = get().seats.map((s) => ({ ...s }));
        seats[0].gold -= amount;
        seats[pen.to].gold += amount;
        set({ seats, gamesPlayed: get().gamesPlayed + 1, game: { ...g, phase: 'ended' }, epoch: get().epoch + 1, interrupt: null });
        return;
      }
      let s = g;
      let guard = 0;
      while (s.phase === 'playing' && guard++ < 600) {
        const p = s.turn;
        const res = policyDecide(ctxFromState(s, p), MEDIUM_FEATURES, 'balanced');
        s = applyMove(s, p, res.move);
      }
      settleNewEvents(s.coinEvents, get().paidEvents);
      set({ game: s, paidEvents: s.coinEvents.length, epoch: get().epoch + 1, interrupt: null });
      if (s.phase === 'ended') {
        finishGame(s, false);
        clearTimer();
        set({ showResult: false });
      }
    },

    skipToResult: (autoNext = false) => {
      clearTimer();
      const g = get().game;
      if (!g || g.phase !== 'playing' || !g.out[0]) return;
      let s = g;
      let guard = 0;
      while (s.phase === 'playing' && guard++ < 600) {
        const p = s.turn;
        const res = policyDecide(ctxFromState(s, p), MEDIUM_FEATURES, 'balanced');
        s = applyMove(s, p, res.move);
      }
      settleNewEvents(s.coinEvents, get().paidEvents);
      set({ game: s, paidEvents: s.coinEvents.length, thinking: null, deadline: null, interrupt: null, epoch: get().epoch + 1 });
      if (s.phase === 'ended' && s.result) {
        const myPlaceIdx = s.result.ranking.indexOf(0);
        const placeName = ['Nhất', 'Nhì', 'Ba', 'Bét'][myPlaceIdx] ?? `Hạng ${myPlaceIdx + 1}`;
        const bet = get().config?.bet ?? 1000;
        const netGold = toCoins(s.result.totals[0] ?? 0, bet);
        finishGame(s, true);
        clearTimer();
        if (autoNext) {
          set({ showResult: false });
          get().startGame();
          const sign = netGold >= 0 ? `+${netGold.toLocaleString('vi-VN')}` : netGold.toLocaleString('vi-VN');
          get().showToast(`Ván trước: về ${placeName} (${sign} vàng)`);
        } else {
          set({ showResult: true });
        }
      }
    },

    resume: () => {
      const g = get().game;
      set({ thinking: null, deadline: null, dealing: false, interrupt: null, epoch: get().epoch + 1 });
      if (!g) return;
      if (g.phase === 'ended') {
        set({ showResult: !!g.result });
        return;
      }
      timer = setTimeout(drive, 600);
    },

    openTable: (config, humanGold, sessionId = null) => {
      clearTimer();
      const seats: SeatInfo[] = [{ id: 0, name: 'Bạn', avatar: 0, isHuman: true, profile: null, gold: humanGold }];
      for (let i = 1; i < config.numPlayers; i++) {
        seats.push(makeBotSeat(i, config.botLevel, seats.map((s) => s.name)));
      }
      set({
        config,
        seats,
        game: null,
        gamesPlayed: 0,
        isFirstGame: true,
        prevWinner: null,
        selected: [],
        hinted: [],
        log: [],
        bubbles: {},
        flights: [],
        emojiFlights: [],
        effect: null,
        showResult: false,
        interrupt: null,
        undoStack: [],
        moveReasons: {},
        evaluations: [],
        lastMoveRating: null,
        lastRecordId: null,
        dealing: false,
        epoch: get().epoch + 1,
        sessionId,
      });
    },

    startGame: (seed, opts) => {
      clearTimer();
      const { config } = get();
      if (!config) return;
      if ((get().seats[0]?.gold ?? 0) < config.bet * WALLET_CONFIG.tienLen.minToPlayMultiplier) {
        get().showToast(`Cần tối thiểu ${(config.bet * WALLET_CONFIG.tienLen.minToPlayMultiplier).toLocaleString('vi-VN')} vàng trên bàn — hãy Thêm vàng.`);
        return;
      }
      const seats = get().seats.map((s) => {
        if (!s.isHuman && s.gold < config.bet * WALLET_CONFIG.tienLen.minBuyInMultiplier) {
          return makeBotSeat(s.id, config.botLevel, get().seats.map((x) => x.name));
        }
        return s;
      });
      const rules = { ...useSettings.getState().rules, numPlayers: config.numPlayers, endMode: config.endMode };
      const isFirst = opts?.isFirstGame ?? get().isFirstGame;
      const game = newGame({ rules, seed: seed ?? randomSeed(), isFirstGame: isFirst, previousWinner: get().prevWinner });
      const reduced = useSettings.getState().reducedMotion;
      playSfx('deal');
      set({
        seats,
        game,
        selected: [],
        hinted: [],
        thinking: null,
        deadline: null,
        dealing: !reduced,
        bubbles: {},
        paidEvents: 0,
        flights: [],
        effect: null,
        showResult: false,
        interrupt: null,
        undoStack: [],
        moveReasons: {},
        evaluations: [],
        lastMoveRating: null,
        lastRecordId: null,
        epoch: get().epoch + 1,
      });
      pushLog({ player: game.turn, kind: 'info', text: `Ván mới — ${names()[game.turn]} đi trước.`, reasons: [] });
      if (!reduced) {
        dealTimer = setTimeout(() => set({ dealing: false }), 450);
      }
      if (game.phase === 'ended') {
        finishGame(game);
        return;
      }
      timer = setTimeout(drive, 900);
    },

    replaySameGame: () => {
      const g = get().game;
      if (!g) return;
      get().startGame(g.seed, { isFirstGame: g.isFirstGame });
    },

    toggleCard: (c) => {
      const sel = get().selected;
      playSfx('select');
      set({ selected: sel.includes(c) ? sel.filter((x) => x !== c) : [...sel, c], hinted: [] });
    },
    setSelected: (cards) => set({ selected: cards, hinted: [] }),
    setHinted: (cards) => set({ hinted: cards }),
    clearSelection: () => set({ selected: [], hinted: [] }),

    smartSelect: (c) => {
      const g = get().game;
      if (!g) return;
      playSfx('select');
      const hand = g.hands[0];
      const top = currentTop(g);
      if (top) {
        const opts = legalPlays(hand, top.combo, null)
          .filter((x) => x.cards.includes(c))
          .sort((a, b) => a.cards.length - b.cards.length || a.top - b.top);
        set({ selected: opts.length ? opts[0].cards : [c], hinted: [] });
        return;
      }
      const a = analyzeHand(hand);
      const g2 = a.groups.find((x) => x.combo.cards.includes(c));
      let cards = g2 ? g2.combo.cards : [c];
      if (g.requiredCard !== null && !cards.includes(g.requiredCard)) {
        const withReq = legalPlays(hand, null, g.requiredCard).filter((x) => x.cards.includes(c));
        cards = withReq.length ? withReq[0].cards : [c];
      }
      set({ selected: cards, hinted: [] });
    },

    playSelected: () => {
      const g = get().game;
      const sel = get().selected;
      if (!g || !sel.length) return;
      const move: Move = { type: 'play', cards: sortCards(sel) };
      const err = validateMove(g, 0, move);
      if (err) {
        get().showToast(err);
        return;
      }
      apply(0, move);
    },

    pass: () => {
      const g = get().game;
      if (!g) return;
      const err = validateMove(g, 0, { type: 'pass' });
      if (err) {
        get().showToast(err);
        return;
      }
      apply(0, { type: 'pass' });
    },

    undoLastTurn: () => {
      if (get().config?.mode !== 'practice') return;
      const stack = get().undoStack;
      if (!stack.length) {
        get().showToast('Chưa có lượt nào để đi lại.');
        return;
      }
      clearTimer();
      const snap = stack[stack.length - 1];
      const seats = get().seats.map((s, i) => ({ ...s, gold: snap.seatsGold[i] ?? s.gold }));
      set({
        game: snap.game,
        seats,
        paidEvents: snap.paidEvents,
        log: get().log.slice(0, snap.logLen),
        moveReasons: snap.moveReasons,
        evaluations: snap.evaluations,
        lastMoveRating: snap.evaluations[snap.evaluations.length - 1] ?? null,
        undoStack: stack.slice(0, -1),
        selected: [],
        hinted: [],
        thinking: null,
        deadline: null,
        interrupt: null,
        showResult: false,
        effect: null,
        epoch: get().epoch + 1,
      });
      get().showToast('Đã đi lại lượt trước của bạn.');
      drive();
    },

    performInterrupt: () => {
      const intr = get().interrupt;
      if (!intr) return;
      clearTimer();
      set({ interrupt: null });
      apply(0, { type: 'play', cards: intr.cards }, { reasons: ['Chặt chen ngang bằng 4 đôi thông dù đã bỏ lượt!'] });
    },

    dismissInterrupt: () => {
      if (!get().interrupt) return;
      if (interruptTimer) clearTimeout(interruptTimer);
      interruptTimer = null;
      set({ interrupt: null });
      drive();
    },

    throwEmoji: (to, emoji) => {
      playSfx('select');
      set((st) => ({ emojiFlights: [...st.emojiFlights.slice(-8), { id: emojiId++, from: 0, to, emoji }] }));
      const replies = EMOJI_REPLIES[emoji] ?? ['Hehe!'];
      const reply = replies[Math.floor(Math.random() * replies.length)];
      setTimeout(() => {
        if (get().seats[to]) bubble(to, reply);
      }, 420);
    },

    recordEvaluation: (ev) => {
      const nextEvals = [...get().evaluations.filter((x) => x.moveIndex !== ev.moveIndex), ev];
      set({
        evaluations: nextEvals,
        lastMoveRating: ev,
      });
      const recId = get().lastRecordId;
      const acc = accuracyFromEvals(nextEvals);
      if (recId && acc !== null) {
        useStats.getState().updateRecordReview(recId, nextEvals, acc);
      }
    },

    cycleSort: () => set({ sortMode: get().sortMode === 'rank' ? 'combo' : 'rank' }),
    closeResult: () => set({ showResult: false }),
    closeTable: () => {
      clearTimer();
      clearBubbleTimers();
      set({ config: null, game: null, seats: [], bubbles: {}, showResult: false, thinking: null, deadline: null, dealing: false, interrupt: null, epoch: get().epoch + 1 });
    },
    showToast: (text) => set({ toast: { text, key: Date.now() } }),
    addHumanGold: (amount) => {
      const seats = get().seats.map((s) => (s.isHuman ? { ...s, gold: s.gold + amount } : s));
      set({ seats });
    },
    setMode: (mode) => {
      const cfg = get().config;
      if (!cfg || cfg.mode === mode) return;
      set({ config: { ...cfg, mode } });
      get().showToast(mode === 'practice' ? 'Đã bật Chế độ Học & Huấn luyện viên.' : 'Đã chuyển sang Chơi nhanh.');
    },
  };
});

export function comboLabelOf(cards: Card[]): string {
  const c = parseCombo(cards);
  return c ? comboName(c) : '';
}
