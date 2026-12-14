import { ALL_BETS, type BetType } from './baccarat.config';
import { betOutcome } from './payouts';
import { type Coup, dealCoup } from './rules';
import { type RandomSource, coupDrawer, isShoeFinished, newShoe, seededRandom } from './shoe';

export type EdgeKey = BetType | 'bankerNoCommission';

export interface SimStats {
  coups: number;
  shoes: number;
  banker: number;
  player: number;
  tie: number;
  playerPair: number;
  bankerPair: number;
  /** Lợi nhuận kỳ vọng mỗi 1 đơn vị cược (âm = nhà cái có lợi). */
  ev: Record<EdgeKey, number>;
}

/** Chạy liên tục nhiều shoe 8 bộ (đúng luật lá cắt) và trả về các ván. */
export function* coupStream(rnd: RandomSource): Generator<Coup> {
  let shoeNo = 1;
  let shoe = newShoe(shoeNo, rnd);
  for (;;) {
    if (isShoeFinished(shoe)) shoe = newShoe(++shoeNo, rnd);
    const d = coupDrawer(shoe);
    const coup = dealCoup(d.draw);
    shoe = d.finish();
    yield coup;
  }
}

/**
 * Mô phỏng n ván để tính tỉ lệ và lợi thế nhà cái theo đúng bảng trả đang dùng
 * (dùng tỉ lệ chính xác, không làm tròn).
 */
export function simulate(n: number, seed = 12345, onProgress?: (done: number) => void): SimStats {
  const rnd = seededRandom(seed);
  const sum: Record<EdgeKey, number> = Object.fromEntries([...ALL_BETS, 'bankerNoCommission'].map((k) => [k, 0])) as Record<EdgeKey, number>;
  let banker = 0;
  let player = 0;
  let tie = 0;
  let pp = 0;
  let bp = 0;
  let shoeNo = 1;
  let shoe = newShoe(shoeNo, rnd);
  for (let i = 0; i < n; i++) {
    if (isShoeFinished(shoe)) shoe = newShoe(++shoeNo, rnd);
    const d = coupDrawer(shoe);
    const c = dealCoup(d.draw);
    shoe = d.finish();
    if (c.winner === 'B') banker++;
    else if (c.winner === 'P') player++;
    else tie++;
    if (c.playerPair) pp++;
    if (c.bankerPair) bp++;
    for (const b of ALL_BETS) {
      const o = betOutcome(b, c, 'commission');
      sum[b] += o.outcome === 'win' ? o.odds : o.outcome === 'lose' ? -1 : 0;
    }
    const nc = betOutcome('banker', c, 'noCommission');
    sum.bankerNoCommission += nc.outcome === 'win' ? nc.odds : nc.outcome === 'lose' ? -1 : 0;
    if (onProgress && i % 100_000 === 0) onProgress(i);
  }
  const ev = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, v / n])) as Record<EdgeKey, number>;
  return { coups: n, shoes: shoeNo, banker: banker / n, player: player / n, tie: tie / n, playerPair: pp / n, bankerPair: bp / n, ev };
}

/** Lợi thế nhà cái (dương) = −EV. */
export function houseEdge(stats: SimStats, key: EdgeKey): number {
  return -stats.ev[key];
}
