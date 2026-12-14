import { randomBytes } from 'node:crypto';
import { decide } from '../src/ai';
import type { BotLevel, BotProfile } from '../src/ai/types';
import {
  DEFAULT_RULES,
  type GameState,
  type Move,
  type PlayerCount,
  type PlayerView,
  applyMove,
  newGame,
  randomSeed,
  timeoutMove,
  toCoins,
  toPlayerView,
  validateMove,
} from '../src/engine';

export const ONLINE_TURN_MS = 25_000;
export const DISCONNECT_GRACE_MS = 30_000;

export interface OnlineSeat {
  seatIndex: number;
  playerId: string;
  name: string;
  avatarVariant: number;
  avatarImage: string | null;
  vipLevel: number;
  isBot: boolean;
  botProfile: BotProfile | null;
  ready: boolean;
  lastSeenAt: number;
  disconnected: boolean;
}

export interface RoomChatMessage {
  id: number;
  time: number;
  sender: string;
  text: string;
}

export interface OnlineSettlement {
  roundNumber: number;
  deltas: { playerId: string; seatIndex: number; deltaGold: number; won: boolean }[];
}

export interface OnlineTienLenRoom {
  code: string;
  title: string;
  bet: number;
  maxPlayers: PlayerCount;
  hostId: string;
  isPublic: boolean;
  botLevel: BotLevel;
  createdAt: number;
  updatedAt: number;
  /** Tăng mỗi khi trạng thái phòng/ván đổi — chống gửi nước đi trên trạng thái cũ. */
  version: number;
  roundNumber: number;
  /** Các ván đã thanh toán (chống thanh toán trùng). */
  settledRounds: number[];
  /** Khoá chống gửi trùng nước đi gần nhất. */
  processedMoveKeys: string[];
  turnDeadline: number | null;
  seats: OnlineSeat[];
  game: GameState | null;
  chat: RoomChatMessage[];
}

export interface RoomSummary {
  code: string;
  title: string;
  bet: number;
  maxPlayers: PlayerCount;
  seatsCount: number;
  humanCount: number;
  status: 'waiting' | 'playing' | 'ended';
  roundNumber: number;
  isPublic: boolean;
}

export interface RoomClientView {
  code: string;
  title: string;
  bet: number;
  maxPlayers: PlayerCount;
  hostId: string;
  mySeatIndex: number;
  version: number;
  roundNumber: number;
  turnDeadline: number | null;
  serverNow: number;
  seats: Omit<OnlineSeat, 'botProfile'>[];
  status: 'waiting' | 'playing' | 'ended';
  /** Chỉ chứa bài của chính người chơi và bài công khai — không bao giờ lộ bài đối thủ giữa ván. */
  view: PlayerView | null;
  result: GameState['result'] | null;
  revealedHands: number[][] | null;
  chat: RoomChatMessage[];
}

const PRESET_CODES = new Set(['TL1000', 'TL5000', 'TL200K', 'TL100K']);
const BOT_NAMES = ['Cô Tư', 'Chú Sáu', 'Anh Ba', 'Chị Hai', 'Ông Bảy', 'Bé Năm'];

function makeCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[bytes[i] % chars.length];
  return out;
}

/**
 * Quản lý phòng Tiến Lên Miền Nam Online:
 * - Bền vững qua snapshot JSON (khôi phục phòng & ván sau khi restart server).
 * - Kiểm soát version nước đi, chống gửi trùng (idempotency), timeout tự đánh/bỏ lượt.
 * - Chính sách mất mạng (30s chờ kết nối lại trước khi bot thay thế) và thanh toán 1 lần.
 */
export class TienLenRoomManager {
  private rooms = new Map<string, OnlineTienLenRoom>();
  private chatSeq = 1;
  private onSettle?: (room: OnlineTienLenRoom, settlement: OnlineSettlement) => void;
  private onPersist?: () => void;

  constructor(opts?: {
    initialSnapshot?: unknown[];
    onSettle?: (room: OnlineTienLenRoom, settlement: OnlineSettlement) => void;
    onPersist?: () => void;
  }) {
    this.onSettle = opts?.onSettle;
    this.onPersist = opts?.onPersist;
    if (Array.isArray(opts?.initialSnapshot) && opts.initialSnapshot.length > 0) {
      this.importRooms(opts.initialSnapshot);
    }
    this.ensurePresets();
  }

  private ensurePresets(): void {
    const presets: { code: string; title: string; bet: number; max: PlayerCount }[] = [
      { code: 'TL1000', title: 'Bàn Tập Sự · Cược 1K', bet: 1_000, max: 4 },
      { code: 'TL5000', title: 'Bàn Phổ Thông · Cược 5K', bet: 5_000, max: 4 },
      { code: 'TL200K', title: 'Bàn Đại Gia · Cược 20K', bet: 20_000, max: 4 },
      { code: 'TL100K', title: 'Bàn VIP Hữu Luân · Cược 100K', bet: 100_000, max: 4 },
    ];
    for (const p of presets) {
      if (!this.rooms.has(p.code)) {
        this.rooms.set(p.code, {
          code: p.code,
          title: p.title,
          bet: p.bet,
          maxPlayers: p.max,
          hostId: 'system',
          isPublic: true,
          botLevel: 'medium',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          version: 1,
          roundNumber: 0,
          settledRounds: [],
          processedMoveKeys: [],
          turnDeadline: null,
          seats: [],
          game: null,
          chat: [
            {
              id: this.chatSeq++,
              time: Date.now(),
              sender: 'Hệ thống',
              text: `Chào mừng tới ${p.title}. Mời bạn bè vào mã ${p.code} hoặc bấm Thêm máy để chơi ngay!`,
            },
          ],
        });
      }
    }
  }

  exportRooms(): OnlineTienLenRoom[] {
    return [...this.rooms.values()];
  }

  importRooms(raw: unknown[]): void {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Partial<OnlineTienLenRoom>;
      if (typeof r.code !== 'string' || !Array.isArray(r.seats)) continue;
      this.rooms.set(r.code, {
        code: r.code,
        title: r.title ?? `Phòng ${r.code}`,
        bet: typeof r.bet === 'number' ? r.bet : 5_000,
        maxPlayers: (r.maxPlayers ?? 4) as PlayerCount,
        hostId: r.hostId ?? 'system',
        isPublic: r.isPublic ?? true,
        botLevel: r.botLevel ?? 'medium',
        createdAt: r.createdAt ?? Date.now(),
        updatedAt: r.updatedAt ?? Date.now(),
        version: r.version ?? 1,
        roundNumber: r.roundNumber ?? 0,
        settledRounds: Array.isArray(r.settledRounds) ? r.settledRounds : [],
        processedMoveKeys: Array.isArray(r.processedMoveKeys) ? r.processedMoveKeys.slice(-60) : [],
        turnDeadline: r.turnDeadline ?? null,
        seats: r.seats,
        game: r.game ?? null,
        chat: Array.isArray(r.chat) ? r.chat.slice(-30) : [],
      });
    }
  }

  private persist(): void {
    this.onPersist?.();
  }

  private finalizeIfEnded(room: OnlineTienLenRoom): void {
    if (!room.game || room.game.phase !== 'ended' || !room.game.result) return;
    room.turnDeadline = null;
    if (room.settledRounds.includes(room.roundNumber)) return;
    room.settledRounds = [...room.settledRounds.slice(-49), room.roundNumber];

    const r = room.game.result;
    const netBySeat = new Array<number>(room.seats.length).fill(0);
    r.placeDelta.forEach((d, idx) => {
      if (idx < netBySeat.length) netBySeat[idx] += toCoins(d, room.bet);
    });
    for (const ev of r.events) {
      const amt = toCoins(ev.amount, room.bet);
      if (ev.from < netBySeat.length) netBySeat[ev.from] -= amt;
      if (ev.to < netBySeat.length) netBySeat[ev.to] += amt;
    }

    const deltas = room.seats.map((s, idx) => ({
      playerId: s.playerId,
      seatIndex: idx,
      deltaGold: Math.trunc(netBySeat[idx] ?? 0),
      won: r.ranking[0] === idx,
    }));

    this.onSettle?.(room, { roundNumber: room.roundNumber, deltas });
  }

  private stepBotsAndTimers(room: OnlineTienLenRoom, now = Date.now()): boolean {
    let changed = false;
    if (!room.game || room.game.phase !== 'playing') return false;

    // Đánh dấu người chơi mất kết nối quá 30s -> bot tạm thời đi giúp khi đến lượt
    for (const s of room.seats) {
      if (!s.isBot && !s.disconnected && now - s.lastSeenAt > DISCONNECT_GRACE_MS) {
        s.disconnected = true;
        changed = true;
      }
    }

    let guard = 0;
    while (room.game && room.game.phase === 'playing' && guard++ < 80) {
      const turn = room.game.turn;
      const seat = room.seats[turn];
      if (!seat) break;
      const isAutoBot = seat.isBot && seat.botProfile;
      const isTimedOut = !seat.isBot && room.turnDeadline !== null && now >= room.turnDeadline;
      const isDisconnectedTurn = !seat.isBot && seat.disconnected;

      if (isAutoBot) {
        const view = toPlayerView(room.game, turn);
        const res = decide(view, seat.botProfile!, { names: room.seats.map((s) => s.name), budgetMs: 120 });
        room.game = applyMove(room.game, turn, res.move);
        room.version += 1;
        changed = true;
      } else if (isTimedOut || isDisconnectedTurn) {
        const mv = timeoutMove(room.game);
        room.game = applyMove(room.game, turn, mv, { auto: true });
        room.version += 1;
        room.chat = [
          ...room.chat.slice(-29),
          { id: this.chatSeq++, time: now, sender: 'Hệ thống', text: `${seat.name} hết giờ — tự động ${mv.type === 'pass' ? 'bỏ lượt' : 'đánh lá nhỏ nhất'}.` },
        ];
        changed = true;
      } else {
        break;
      }
    }

    if (room.game.phase === 'ended') {
      this.finalizeIfEnded(room);
      changed = true;
    } else if (changed || room.turnDeadline === null) {
      room.turnDeadline = now + ONLINE_TURN_MS;
    }
    if (changed) room.updatedAt = now;
    return changed;
  }

  listPublic(): RoomSummary[] {
    const out: RoomSummary[] = [];
    for (const r of this.rooms.values()) {
      if (!r.isPublic) continue;
      out.push({
        code: r.code,
        title: r.title,
        bet: r.bet,
        maxPlayers: r.maxPlayers,
        seatsCount: r.seats.length,
        humanCount: r.seats.filter((s) => !s.isBot).length,
        status: !r.game ? 'waiting' : r.game.phase === 'ended' ? 'ended' : 'playing',
        roundNumber: r.roundNumber,
        isPublic: r.isPublic,
      });
    }
    return out;
  }

  createRoom(opts: {
    hostId: string;
    hostName: string;
    avatarVariant: number;
    avatarImage: string | null;
    vipLevel: number;
    title?: string;
    bet: number;
    maxPlayers: PlayerCount;
    isPublic?: boolean;
    botLevel?: BotLevel;
  }): OnlineTienLenRoom {
    let code = makeCode();
    let tries = 0;
    while (this.rooms.has(code) && tries++ < 30) code = makeCode();
    const now = Date.now();
    const room: OnlineTienLenRoom = {
      code,
      title: opts.title?.trim() || `Phòng của ${opts.hostName}`,
      bet: opts.bet,
      maxPlayers: opts.maxPlayers,
      hostId: opts.hostId,
      isPublic: opts.isPublic ?? true,
      botLevel: opts.botLevel ?? 'medium',
      createdAt: now,
      updatedAt: now,
      version: 1,
      roundNumber: 0,
      settledRounds: [],
      processedMoveKeys: [],
      turnDeadline: null,
      seats: [
        {
          seatIndex: 0,
          playerId: opts.hostId,
          name: opts.hostName,
          avatarVariant: opts.avatarVariant,
          avatarImage: opts.avatarImage,
          vipLevel: opts.vipLevel,
          isBot: false,
          botProfile: null,
          ready: true,
          lastSeenAt: now,
          disconnected: false,
        },
      ],
      game: null,
      chat: [{ id: this.chatSeq++, time: now, sender: 'Hệ thống', text: `${opts.hostName} đã tạo phòng ${code}. Chia sẻ mã này để bạn bè cùng vào!` }],
    };
    this.rooms.set(code, room);
    this.persist();
    return room;
  }

  joinRoom(
    codeInput: string,
    player: { id: string; name: string; avatarVariant: number; avatarImage: string | null; vipLevel: number },
  ): OnlineTienLenRoom {
    const code = codeInput.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) throw new Error(`Không tìm thấy phòng có mã ${code}.`);
    const now = Date.now();
    const existing = room.seats.find((s) => s.playerId === player.id);
    if (existing) {
      existing.name = player.name;
      existing.avatarVariant = player.avatarVariant;
      existing.avatarImage = player.avatarImage;
      existing.vipLevel = player.vipLevel;
      existing.lastSeenAt = now;
      existing.disconnected = false;
      room.updatedAt = now;
      this.persist();
      return room;
    }
    if (room.game && room.game.phase === 'playing') {
      throw new Error('Phòng đang trong ván đấu, vui lòng đợi ván kết thúc.');
    }
    const botIdx = room.seats.findIndex((s) => s.isBot);
    if (room.seats.length >= room.maxPlayers && botIdx === -1) {
      throw new Error('Phòng đã đủ người.');
    }
    const newSeat: OnlineSeat = {
      seatIndex: botIdx !== -1 && room.seats.length >= room.maxPlayers ? botIdx : room.seats.length,
      playerId: player.id,
      name: player.name,
      avatarVariant: player.avatarVariant,
      avatarImage: player.avatarImage,
      vipLevel: player.vipLevel,
      isBot: false,
      botProfile: null,
      ready: true,
      lastSeenAt: now,
      disconnected: false,
    };
    if (botIdx !== -1 && room.seats.length >= room.maxPlayers) room.seats[botIdx] = newSeat;
    else room.seats.push(newSeat);

    if (room.hostId === 'system' || !room.seats.some((s) => s.playerId === room.hostId && !s.isBot)) {
      room.hostId = player.id;
    }
    room.version += 1;
    room.updatedAt = now;
    room.chat = [...room.chat.slice(-29), { id: this.chatSeq++, time: now, sender: 'Hệ thống', text: `${player.name} đã vào phòng.` }];
    this.persist();
    return room;
  }

  setReady(codeInput: string, playerId: string, ready: boolean): OnlineTienLenRoom {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room) throw new Error('Không tìm thấy phòng.');
    const seat = room.seats.find((s) => s.playerId === playerId);
    if (!seat) throw new Error('Bạn không ở trong phòng này.');
    seat.ready = ready;
    seat.lastSeenAt = Date.now();
    seat.disconnected = false;
    room.version += 1;
    room.updatedAt = Date.now();
    this.persist();
    return room;
  }

  fillWithBots(codeInput: string): OnlineTienLenRoom {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room) throw new Error('Không tìm thấy phòng.');
    if (room.game && room.game.phase === 'playing') return room;
    const now = Date.now();
    while (room.seats.length < room.maxPlayers) {
      const idx = room.seats.length;
      const used = new Set(room.seats.map((s) => s.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) ?? `Máy ${idx + 1}`;
      room.seats.push({
        seatIndex: idx,
        playerId: `bot_${idx}_${room.code}`,
        name,
        avatarVariant: (idx + 2) % 8,
        avatarImage: null,
        vipLevel: 2 + (idx % 4),
        isBot: true,
        botProfile: { level: room.botLevel, personality: 'balanced' },
        ready: true,
        lastSeenAt: now,
        disconnected: false,
      });
    }
    room.version += 1;
    room.updatedAt = now;
    this.persist();
    return room;
  }

  startGame(codeInput: string, requesterId: string): OnlineTienLenRoom {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room) throw new Error('Không tìm thấy phòng.');
    if (room.seats.length < 2) {
      this.fillWithBots(room.code);
    }
    if (room.hostId !== 'system' && room.hostId !== requesterId && room.seats.some((s) => s.playerId === room.hostId && !s.isBot)) {
      throw new Error('Chỉ chủ phòng mới có thể bắt đầu ván.');
    }
    if (room.seats.some((s) => !s.isBot && !s.ready)) {
      throw new Error('Vẫn còn người chơi chưa bấm Sẵn sàng.');
    }
    const now = Date.now();
    const n = Math.min(4, Math.max(2, room.seats.length)) as PlayerCount;
    room.seats = room.seats.slice(0, n).map((s, i) => ({ ...s, seatIndex: i, lastSeenAt: now, disconnected: false }));
    const rules = { ...DEFAULT_RULES, numPlayers: n };
    room.roundNumber += 1;
    room.version += 1;
    room.processedMoveKeys = [];
    room.game = newGame({ seed: randomSeed(), rules, isFirstGame: room.roundNumber === 1 });
    room.turnDeadline = now + ONLINE_TURN_MS;
    room.updatedAt = now;
    this.stepBotsAndTimers(room, now);
    this.persist();
    return room;
  }

  playMove(
    codeInput: string,
    playerId: string,
    move: Move,
    opts?: { expectedVersion?: number; moveKey?: string },
  ): OnlineTienLenRoom {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room || !room.game || room.game.phase !== 'playing') throw new Error('Ván đấu chưa bắt đầu hoặc đã kết thúc.');
    if (opts?.moveKey && room.processedMoveKeys.includes(opts.moveKey)) {
      return room; // Chống xử lý trùng nước đi khi gửi lại do mạng chập chờn
    }
    if (typeof opts?.expectedVersion === 'number' && opts.expectedVersion !== room.version) {
      const err = new Error('Trạng thái bàn đã thay đổi, vui lòng đồng bộ lại lượt mới nhất.');
      (err as Error & { statusCode?: number }).statusCode = 409;
      throw err;
    }
    const seatIdx = room.seats.findIndex((s) => s.playerId === playerId);
    if (seatIdx === -1) throw new Error('Bạn không ở trong phòng này.');
    const now = Date.now();
    room.seats[seatIdx].lastSeenAt = now;
    room.seats[seatIdx].disconnected = false;

    if (room.game.turn !== seatIdx) throw new Error('Chưa tới lượt của bạn.');
    const err = validateMove(room.game, seatIdx, move);
    if (err) throw new Error(err);

    room.game = applyMove(room.game, seatIdx, move);
    room.version += 1;
    room.turnDeadline = room.game.phase === 'playing' ? now + ONLINE_TURN_MS : null;
    if (opts?.moveKey) room.processedMoveKeys = [...room.processedMoveKeys.slice(-59), opts.moveKey];
    room.updatedAt = now;

    this.stepBotsAndTimers(room, now);
    this.finalizeIfEnded(room);
    this.persist();
    return room;
  }

  sendChat(codeInput: string, sender: string, text: string): OnlineTienLenRoom {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room) throw new Error('Không tìm thấy phòng.');
    const clean = text.trim().slice(0, 120);
    if (clean) {
      room.chat = [...room.chat.slice(-29), { id: this.chatSeq++, time: Date.now(), sender, text: clean }];
      room.updatedAt = Date.now();
      this.persist();
    }
    return room;
  }

  leaveRoom(codeInput: string, playerId: string): void {
    const code = codeInput.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return;
    const idx = room.seats.findIndex((s) => s.playerId === playerId);
    if (idx === -1) return;
    const now = Date.now();
    if (room.game && room.game.phase === 'playing') {
      const oldName = room.seats[idx].name;
      room.seats[idx] = {
        ...room.seats[idx],
        playerId: `bot_sub_${idx}_${now}`,
        name: `${oldName} (Máy)`,
        isBot: true,
        botProfile: { level: room.botLevel, personality: 'balanced' },
        disconnected: false,
      };
      room.chat = [...room.chat.slice(-29), { id: this.chatSeq++, time: now, sender: 'Hệ thống', text: `${oldName} rời bàn — máy tạm chơi nốt ván.` }];
      room.version += 1;
      this.stepBotsAndTimers(room, now);
    } else {
      room.seats.splice(idx, 1);
      room.seats = room.seats.map((s, i) => ({ ...s, seatIndex: i }));
      room.version += 1;
    }

    const nextHuman = room.seats.find((s) => !s.isBot);
    if (nextHuman) {
      room.hostId = nextHuman.playerId;
    } else if (!PRESET_CODES.has(room.code)) {
      this.rooms.delete(code);
    } else {
      room.hostId = 'system';
      room.seats = [];
      room.game = null;
      room.turnDeadline = null;
    }
    this.persist();
  }

  getClientView(codeInput: string, playerId: string, now = Date.now()): RoomClientView | null {
    const room = this.rooms.get(codeInput.trim().toUpperCase());
    if (!room) return null;
    const mySeatIndex = room.seats.findIndex((s) => s.playerId === playerId);
    if (mySeatIndex >= 0 && !room.seats[mySeatIndex].isBot) {
      room.seats[mySeatIndex].lastSeenAt = now;
      room.seats[mySeatIndex].disconnected = false;
    }
    if (this.stepBotsAndTimers(room, now)) {
      this.persist();
    }
    const status: RoomClientView['status'] = !room.game ? 'waiting' : room.game.phase === 'ended' ? 'ended' : 'playing';
    const view = room.game && mySeatIndex >= 0 ? toPlayerView(room.game, mySeatIndex) : null;
    return {
      code: room.code,
      title: room.title,
      bet: room.bet,
      maxPlayers: room.maxPlayers,
      hostId: room.hostId,
      mySeatIndex,
      version: room.version,
      roundNumber: room.roundNumber,
      turnDeadline: room.turnDeadline,
      serverNow: now,
      seats: room.seats.map(({ botProfile: _bp, ...rest }) => rest),
      status,
      view,
      result: room.game?.result ?? null,
      revealedHands: room.game?.phase === 'ended' ? room.game.hands : null,
      chat: room.chat,
    };
  }
}
