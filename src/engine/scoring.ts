import { type Card, RANK_ACE, cardLabel, groupByRank, isTwo, rankLabel } from './cards';
import { twoValue } from './combos';
import { type PlayerCount, SCORING } from './rules.config';
import type { CoinEvent, GameResult, GameState, PlayerId, ThoiItem } from './types';

export function nextPlayerOf(n: number, p: PlayerId, dir: 'cw' | 'ccw'): PlayerId {
  return dir === 'cw' ? (p + 1) % n : (p - 1 + n) % n;
}

/** Thứ tự lượt bắt đầu từ người sau `from`. */
export function orderAfter(n: number, from: PlayerId, dir: 'cw' | 'ccw'): PlayerId[] {
  const out: PlayerId[] = [];
  let p = from;
  for (let i = 0; i < n - 1; i++) {
    p = nextPlayerOf(n, p, dir);
    out.push(p);
  }
  return out;
}

/**
 * Thối: heo (đen 0,5B, đỏ 1B) + hàng còn trên tay.
 * Tứ quý (không phải heo) 2B; đôi thông tách từ lá không phải heo sau khi bỏ tứ quý:
 * mỗi dải đôi liên tiếp dài 3 → 1,5B, dài ≥4 → 3B. Tứ quý heo tính theo 4 lá heo.
 */
export function computeThoi(hand: readonly Card[]): { items: ThoiItem[]; total: number } {
  const t = SCORING.chop;
  const items: ThoiItem[] = [];
  for (const c of hand) {
    if (isTwo(c)) items.push({ label: `Heo ${cardLabel(c)}`, value: twoValue(c, t.blackTwo, t.redTwo) });
  }
  const byRank = groupByRank(hand.filter((c) => !isTwo(c)));
  const used = new Array<boolean>(13).fill(false);
  for (let r = 0; r <= RANK_ACE; r++) {
    if (byRank[r].length === 4) {
      items.push({ label: `Tứ quý ${rankLabel(r)}`, value: t.quad });
      used[r] = true;
    }
  }
  let r = 0;
  while (r <= RANK_ACE) {
    if (!used[r] && byRank[r].length >= 2) {
      let e = r;
      while (e + 1 <= RANK_ACE && !used[e + 1] && byRank[e + 1].length >= 2) e++;
      const len = e - r + 1;
      if (len >= 3) {
        items.push({
          label: `${len} đôi thông ${rankLabel(r)}→${rankLabel(e)}`,
          value: len >= 4 ? t.pairSeq4 : t.pairSeq3,
        });
      }
      r = e + 1;
    } else r++;
  }
  return { items, total: items.reduce((s, i) => s + i.value, 0) };
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

function sumEvents(events: readonly CoinEvent[], base: number[]): number[] {
  const totals = [...base];
  for (const e of events) {
    totals[e.from] -= e.amount;
    totals[e.to] += e.amount;
  }
  return totals.map(round2);
}

/** Tính kết quả và vàng (đơn vị B) khi ván kết thúc. */
export function computeResult(s: GameState): GameResult {
  const n = s.n;
  const dir = s.rules.direction;
  const events: CoinEvent[] = [...s.coinEvents];
  const cardsLeft = s.hands.map((h) => h.length);
  const thoi: GameResult['thoi'] = [];
  const at = s.moveCount;

  if (s.instantWin) {
    const w = s.instantWin.player;
    for (const p of orderAfter(n, w, dir)) {
      events.push({ kind: 'instant', from: p, to: w, amount: SCORING.instantWin, note: `Tới trắng (${s.instantWin.label})`, moveIndex: at });
    }
    const ranking = [w, ...orderAfter(n, w, dir)];
    return {
      endMode: 'instant',
      ranking,
      placeDelta: new Array<number>(n).fill(0),
      events,
      totals: sumEvents(events, new Array<number>(n).fill(0)),
      thoi,
      cong: [],
      instantWin: s.instantWin,
      cardsLeft,
    };
  }

  const winner = s.finished[0];
  const congOrdered = winner === undefined ? [...s.cong] : orderAfter(n, winner, dir).filter((p) => s.cong.includes(p));

  if (s.rules.endMode === 'count') {
    const others = orderAfter(n, winner, dir);
    for (const p of others) {
      const isCong = s.cong.includes(p);
      const cards = isCong ? 13 : s.hands[p].length;
      const amount = round2(cards * (isCong ? SCORING.perCardCong : SCORING.perCard));
      if (amount > 0) {
        events.push({
          kind: 'cards',
          from: p,
          to: winner,
          amount,
          note: isCong ? `Cóng: ${cards} lá × ${SCORING.perCardCong}B` : `Còn ${cards} lá × ${SCORING.perCard}B`,
          moveIndex: at,
        });
      }
      const th = computeThoi(s.hands[p]);
      if (th.total > 0) {
        thoi.push({ player: p, items: th.items, total: th.total });
        events.push({ kind: 'thoi', from: p, to: winner, amount: th.total, note: `Thối ${th.items.map((i) => i.label).join(', ')}`, moveIndex: at });
      }
    }
    const active = others.filter((p) => !s.cong.includes(p));
    active.sort((a, b) => s.hands[a].length - s.hands[b].length);
    const ranking = [winner, ...active, ...congOrdered];
    return {
      endMode: 'count',
      ranking,
      placeDelta: new Array<number>(n).fill(0),
      events,
      totals: sumEvents(events, new Array<number>(n).fill(0)),
      thoi,
      cong: congOrdered,
      instantWin: null,
      cardsLeft,
    };
  }

  // Xếp hạng
  const remaining = orderAfter(n, s.finished[s.finished.length - 1] ?? 0, dir).filter((p) => !s.out[p]);
  const ranking = [...s.finished, ...remaining, ...congOrdered];
  for (let p = 0; p < n; p++) if (!ranking.includes(p)) ranking.push(p);
  const table = SCORING.ranking[n as PlayerCount];
  const placeDelta = new Array<number>(n).fill(0);
  ranking.forEach((p, i) => {
    placeDelta[p] = table[i];
  });

  for (const p of congOrdered) {
    events.push({ kind: 'cong', from: p, to: winner, amount: SCORING.congExtra, note: 'Cóng (chưa đánh được lá nào)', moveIndex: at });
  }
  const last = ranking[ranking.length - 1];
  const thoiPayers = new Set<PlayerId>(congOrdered);
  if (last !== winner) thoiPayers.add(last);
  for (const p of ranking) {
    if (!thoiPayers.has(p)) continue;
    const th = computeThoi(s.hands[p]);
    if (th.total > 0) {
      thoi.push({ player: p, items: th.items, total: th.total });
      events.push({ kind: 'thoi', from: p, to: winner, amount: th.total, note: `Thối ${th.items.map((i) => i.label).join(', ')}`, moveIndex: at });
    }
  }

  return {
    endMode: 'ranking',
    ranking,
    placeDelta,
    events,
    totals: sumEvents(events, placeDelta),
    thoi,
    cong: congOrdered,
    instantWin: null,
    cardsLeft,
  };
}

/** Đổi đơn vị B → vàng (làm tròn). */
export function toCoins(amountB: number, bet: number): number {
  return Math.round(amountB * bet);
}

/**
 * Rời bàn khi ván đang chơi (người chưa về): tính như về Bét.
 * Xếp hạng: tiền hạng Bét + (cóng nếu chưa đánh lá nào) + thối bài trên tay.
 * Đếm lá: số lá còn lại (cóng tính 13 lá × 0,2B) + thối.
 * Trả cho người còn chơi có ít lá nhất (người sắp về).
 */
export function forfeitPenalty(s: GameState, p: PlayerId): { amount: number; to: PlayerId; items: ThoiItem[] } | null {
  if (s.phase !== 'playing' || s.out[p]) return null;
  const n = s.n;
  const items: ThoiItem[] = [];
  if (s.rules.endMode === 'ranking') {
    const table = SCORING.ranking[n as PlayerCount];
    items.push({ label: 'Rời bàn — tính như về Bét', value: Math.abs(table[n - 1]) });
    if (!s.hasPlayed[p]) items.push({ label: 'Cóng (chưa đánh lá nào)', value: SCORING.congExtra });
  } else {
    const cards = s.hasPlayed[p] ? s.hands[p].length : 13;
    const per = s.hasPlayed[p] ? SCORING.perCard : SCORING.perCardCong;
    items.push({ label: `Rời bàn — còn ${cards} lá × ${per}B`, value: round2(cards * per) });
  }
  items.push(...computeThoi(s.hands[p]).items);
  const others = orderAfter(n, p, s.rules.direction).filter((q) => !s.out[q]);
  const candidates = others.length ? others : orderAfter(n, p, s.rules.direction);
  const to = [...candidates].sort((a, b) => s.hands[a].length - s.hands[b].length)[0];
  return { amount: round2(items.reduce((a, i) => a + i.value, 0)), to, items };
}

export function rankNameOf(place: number, n: number): string {
  if (place === n - 1 && n > 1) return 'Bét';
  return ['Nhất', 'Nhì', 'Ba', 'Bét'][place] ?? `Hạng ${place + 1}`;
}
