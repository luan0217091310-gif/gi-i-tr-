import { createHmac } from 'node:crypto';
import { type Coup, type TableType, dealCoup, freshDeckCards } from '../src/baccarat/engine';
import type { RoadEntry } from '../src/baccarat/tableLogic';
import { type TaiXiuRoll, rollDiceFromInts } from '../src/taixiu/engine/taixiu';

/**
 * Động cơ Bàn Live đồng bộ đa người chơi theo đồng hồ chuẩn server (Deterministic Epoch Clock).
 * - Chu kỳ liên tục 38 giây: 15s đặt cược → 3s chia bài / lắc xúc xắc → 20s tự mở (hết 20s tự động mở).
 * - Mỗi 50 ván tự động tạo cầu / shoe mới (roundsPerShoe = 50).
 * - Mọi người chơi truy cập cùng một bàn (kể cả trên Vercel Serverless) đều thấy CHUNG 1 cầu, CHUNG đồng hồ!
 */

export const LIVE_TIMING = {
  bettingSec: 15,
  actionSec: 3,
  revealSec: 20,
  totalSec: 38,
  roundsPerShoe: 50,
  /**
   * Chính sách shoe & cầu:
   * - Bàn Live đồng bộ: dùng shoe 8 bộ cố định theo shoeIndex và reset bảng cầu mới sau đúng 50 ván (để mọi người chung cầu).
   * - Bàn Học Tập Baccarat (Solo): giữ nguyên luật lá cắt 14–20 lá cuối của engine gốc (src/baccarat/engine/shoe.ts).
   */
  cutCardPolicy: 'live-50-round-sync-vs-solo-cut-card',
  /** Khoá cược ngay khi hết bettingSec (giây 15); thanh toán chỉ xảy ra sau khi kết thúc phase betting. */
  lockAtSec: 15,
} as const;

export type LivePhase = 'betting' | 'action' | 'reveal';

export interface LiveTableDef {
  id: string;
  game: 'baccarat' | 'taixiu';
  name: string;
  subtitle: string;
  tableType?: TableType;
  minBet: number;
  maxBet: number;
  minVipLevel: number;
  /** Độ lệch giây giữa các bàn để sảnh luôn có bàn đang nhận cược. */
  offsetSec: number;
}

export const LIVE_TABLES: readonly LiveTableDef[] = [
  {
    id: 'bac-hall',
    game: 'baccarat',
    name: 'Baccarat Đại Sảnh',
    subtitle: 'Có hoa hồng · Cầu 50 ván đồng bộ',
    tableType: 'commission',
    minBet: 5_000,
    maxBet: 500_000,
    minVipLevel: 1,
    offsetSec: 0,
  },
  {
    id: 'bac-royal',
    game: 'baccarat',
    name: 'Baccarat Hoàng Gia',
    subtitle: 'Không hoa hồng · Super 6 tới 20:1',
    tableType: 'noCommission',
    minBet: 10_000,
    maxBet: 1_000_000,
    minVipLevel: 1,
    offsetSec: 12,
  },
  {
    id: 'bac-pro',
    game: 'baccarat',
    name: 'Baccarat Cao Thủ',
    subtitle: 'Có hoa hồng · Mức cược lớn',
    tableType: 'commission',
    minBet: 20_000,
    maxBet: 2_000_000,
    minVipLevel: 1,
    offsetSec: 24,
  },
  {
    id: 'bac-vip',
    game: 'baccarat',
    name: 'Baccarat VIP Hoàng Kim',
    subtitle: 'Không hoa hồng · Bàn VIP tối đa 5M',
    tableType: 'noCommission',
    minBet: 50_000,
    maxBet: 5_000_000,
    minVipLevel: 1,
    offsetSec: 6,
  },
  {
    id: 'tx-classic',
    game: 'taixiu',
    name: 'Tài Xỉu Cổ Điển',
    subtitle: 'Xúc xắc 3D · Tự mở bát 20s',
    minBet: 5_000,
    maxBet: 500_000,
    minVipLevel: 1,
    offsetSec: 0,
  },
  {
    id: 'tx-vip',
    game: 'taixiu',
    name: 'Tài Xỉu Hoàng Kim',
    subtitle: 'Mức cược cao · Cầu 50 phiên mới',
    minBet: 20_000,
    maxBet: 2_000_000,
    minVipLevel: 1,
    offsetSec: 16,
  },
  {
    id: 'tx-master',
    game: 'taixiu',
    name: 'Tài Xỉu Cao Thủ 5M',
    subtitle: 'Bàn lớn · Tất tay tới 5 triệu',
    minBet: 50_000,
    maxBet: 5_000_000,
    minVipLevel: 1,
    offsetSec: 28,
  },
];

const TABLE_SECRET = () => process.env.TABLE_SECRET || 'huuluan-live-tables-deterministic-seed';

function makeDeterministicRng(seedKey: string): (maxExclusive: number) => number {
  let counter = 0;
  return (maxExclusive: number) => {
    const buf = createHmac('sha256', TABLE_SECRET()).update(`${seedKey}:${counter++}`).digest();
    const u32 = buf.readUInt32BE(0);
    return u32 % maxExclusive;
  };
}

/**
 * Đếm người đang xem thật của từng bàn: mỗi lần client hỏi trạng thái bàn thì đánh dấu,
 * quá PRESENCE_TTL_MS không hỏi lại thì không tính nữa. Không bao giờ cộng thêm số giả.
 * (Trên Serverless mỗi instance đếm riêng nên con số có thể thấp hơn thực tế, nhưng không thổi phồng.)
 */
export const PRESENCE_TTL_MS = 20_000;

export class LivePresence {
  private seen = new Map<string, Map<string, number>>();

  touch(tableId: string, viewerKey: string, now = Date.now()): void {
    let m = this.seen.get(tableId);
    if (!m) {
      m = new Map();
      this.seen.set(tableId, m);
    }
    m.set(viewerKey, now);
  }

  count(tableId: string, now = Date.now()): number {
    const m = this.seen.get(tableId);
    if (!m) return 0;
    for (const [k, t] of m) if (now - t > PRESENCE_TTL_MS) m.delete(k);
    return m.size;
  }
}

export interface LiveClockSnapshot {
  now: number;
  roundId: string;
  shoeIndex: number;
  roundInShoe: number;
  roundsPerShoe: number;
  phase: LivePhase;
  phaseElapsedSec: number;
  phaseRemainingSec: number;
  bettingSec: number;
  actionSec: number;
  revealSec: number;
}

export function getTableClock(def: LiveTableDef, nowMs = Date.now()): LiveClockSnapshot {
  const shiftedSec = Math.floor(nowMs / 1000) + def.offsetSec;
  const roundIdx = Math.floor(shiftedSec / LIVE_TIMING.totalSec);
  const inRoundSec = ((shiftedSec % LIVE_TIMING.totalSec) + LIVE_TIMING.totalSec) % LIVE_TIMING.totalSec;
  const shoeIndex = Math.floor(roundIdx / LIVE_TIMING.roundsPerShoe) + 1;
  const roundInShoe = (roundIdx % LIVE_TIMING.roundsPerShoe) + 1;

  let phase: LivePhase;
  let phaseElapsedSec: number;
  let phaseRemainingSec: number;

  if (inRoundSec < LIVE_TIMING.bettingSec) {
    phase = 'betting';
    phaseElapsedSec = inRoundSec;
    phaseRemainingSec = LIVE_TIMING.bettingSec - inRoundSec;
  } else if (inRoundSec < LIVE_TIMING.bettingSec + LIVE_TIMING.actionSec) {
    phase = 'action';
    phaseElapsedSec = inRoundSec - LIVE_TIMING.bettingSec;
    phaseRemainingSec = LIVE_TIMING.bettingSec + LIVE_TIMING.actionSec - inRoundSec;
  } else {
    phase = 'reveal';
    phaseElapsedSec = inRoundSec - LIVE_TIMING.bettingSec - LIVE_TIMING.actionSec;
    phaseRemainingSec = LIVE_TIMING.totalSec - inRoundSec;
  }

  return {
    now: nowMs,
    roundId: `${def.id}-s${shoeIndex}-r${roundInShoe}`,
    shoeIndex,
    roundInShoe,
    roundsPerShoe: LIVE_TIMING.roundsPerShoe,
    phase,
    phaseElapsedSec,
    phaseRemainingSec,
    bettingSec: LIVE_TIMING.bettingSec,
    actionSec: LIVE_TIMING.actionSec,
    revealSec: LIVE_TIMING.revealSec,
  };
}

/** Sinh bộ 50 ván Baccarat đồng bộ từ 1 shoe 8 bộ được xào bằng seed cố định của shoeIndex. */
export function generateBaccaratShoeRounds(tableId: string, shoeIndex: number, count: number): Coup[] {
  const nextInt = makeDeterministicRng(`bac:${tableId}:${shoeIndex}`);
  const deck = freshDeckCards();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = nextInt(i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  let pos = 0;
  const draw = () => deck[pos++ % deck.length];
  const coups: Coup[] = [];
  for (let i = 0; i < count; i++) {
    coups.push(dealCoup(draw));
  }
  return coups;
}

export function generateTaiXiuRound(tableId: string, shoeIndex: number, roundInShoe: number): TaiXiuRoll {
  const nextInt = makeDeterministicRng(`tx:${tableId}:${shoeIndex}:${roundInShoe}`);
  return rollDiceFromInts(nextInt);
}

export interface LiveBaccaratState {
  def: LiveTableDef;
  clock: LiveClockSnapshot;
  /** Số người đang xem thật (do app.ts gắn từ LivePresence; 0 nếu chưa ai). */
  playersOnline: number;
  /** Các ván đã hoàn thành trong shoe 50 ván hiện tại (để vẽ đủ 5 bảng cầu). */
  history: RoadEntry[];
  /** Ván hiện tại: chỉ trả về bài khi đã hết 15s đặt cược (phase !== 'betting'). */
  currentCoup: Coup | null;
}

export interface LiveTaiXiuHistoryItem {
  roundInShoe: number;
  dice: [number, number, number];
  total: number;
  outcome: 'tai' | 'xiu' | 'triple';
}

export interface LiveTaiXiuState {
  def: LiveTableDef;
  clock: LiveClockSnapshot;
  playersOnline: number;
  history: LiveTaiXiuHistoryItem[];
  /** Kết quả 3 xúc xắc hiện tại: chỉ mở khi hết 15s đặt cược (phase !== 'betting'). */
  currentRoll: TaiXiuRoll | null;
}

function coupToRoad(c: Coup): RoadEntry {
  return {
    winner: c.winner,
    playerPair: c.playerPair,
    bankerPair: c.bankerPair,
    natural: c.natural,
    playerTotal: c.playerTotal,
    bankerTotal: c.bankerTotal,
  };
}

export function getLiveBaccaratState(tableId: string, nowMs = Date.now()): LiveBaccaratState | null {
  const def = LIVE_TABLES.find((t) => t.id === tableId && t.game === 'baccarat');
  if (!def) return null;
  const clock = getTableClock(def, nowMs);
  const coups = generateBaccaratShoeRounds(def.id, clock.shoeIndex, clock.roundInShoe);
  const completedCount = clock.phase === 'reveal' && clock.phaseRemainingSec <= 1 ? clock.roundInShoe : clock.roundInShoe - 1;
  const history = coups.slice(0, completedCount).map(coupToRoad);
  const currentCoup = clock.phase === 'betting' ? null : coups[clock.roundInShoe - 1];
  return {
    def,
    clock,
    playersOnline: 0,
    history,
    currentCoup,
  };
}

export function getLiveTaiXiuState(tableId: string, nowMs = Date.now()): LiveTaiXiuState | null {
  const def = LIVE_TABLES.find((t) => t.id === tableId && t.game === 'taixiu');
  if (!def) return null;
  const clock = getTableClock(def, nowMs);
  const completedCount = clock.phase === 'reveal' && clock.phaseRemainingSec <= 1 ? clock.roundInShoe : clock.roundInShoe - 1;
  const history: LiveTaiXiuHistoryItem[] = [];
  for (let r = 1; r <= completedCount; r++) {
    const roll = generateTaiXiuRound(def.id, clock.shoeIndex, r);
    history.push({ roundInShoe: r, dice: roll.dice, total: roll.total, outcome: roll.outcome });
  }
  const currentRoll = clock.phase === 'betting' ? null : generateTaiXiuRound(def.id, clock.shoeIndex, clock.roundInShoe);
  return {
    def,
    clock,
    playersOnline: 0,
    history,
    currentRoll,
  };
}

export function getLiveRoundResult(
  tableId: string,
  roundId: string,
  nowMs = Date.now(),
): { ready: boolean; game: 'baccarat' | 'taixiu'; tableType?: TableType; coup?: Coup; roll?: TaiXiuRoll } | null {
  const def = LIVE_TABLES.find((t) => t.id === tableId);
  if (!def) return null;
  const m = /-s(\d+)-r(\d+)$/.exec(roundId);
  if (!m) return null;
  const shoeIndex = Number(m[1]);
  const roundInShoe = Number(m[2]);
  if (!Number.isInteger(shoeIndex) || !Number.isInteger(roundInShoe) || roundInShoe < 1 || roundInShoe > LIVE_TIMING.roundsPerShoe) {
    return null;
  }
  const cur = getTableClock(def, nowMs);
  const isPastRound = shoeIndex < cur.shoeIndex || (shoeIndex === cur.shoeIndex && roundInShoe < cur.roundInShoe);
  const isCurrentRevealed = shoeIndex === cur.shoeIndex && roundInShoe === cur.roundInShoe && cur.phase !== 'betting';
  if (!isPastRound && !isCurrentRevealed) {
    return { ready: false, game: def.game, tableType: def.tableType };
  }
  if (def.game === 'baccarat') {
    const coups = generateBaccaratShoeRounds(def.id, shoeIndex, roundInShoe);
    return { ready: true, game: 'baccarat', tableType: def.tableType ?? 'commission', coup: coups[roundInShoe - 1] };
  }
  const roll = generateTaiXiuRound(def.id, shoeIndex, roundInShoe);
  return { ready: true, game: 'taixiu', roll };
}

export function listLiveTablesSummary(nowMs = Date.now()) {
  return LIVE_TABLES.map((def) => {
    const clock = getTableClock(def, nowMs);
    if (def.game === 'baccarat') {
      const st = getLiveBaccaratState(def.id, nowMs)!;
      return {
        def,
        clock,
        playersOnline: st.playersOnline,
        recentBaccarat: st.history.slice(-18),
        recentTaiXiu: [] as LiveTaiXiuHistoryItem[],
      };
    }
    const st = getLiveTaiXiuState(def.id, nowMs)!;
    return {
      def,
      clock,
      playersOnline: st.playersOnline,
      recentBaccarat: [] as RoadEntry[],
      recentTaiXiu: st.history.slice(-18),
    };
  });
}
