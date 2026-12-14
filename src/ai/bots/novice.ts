import { rankOf } from '../../engine/cards';
import { type Combo, isBomb, isTwos } from '../../engine/combos';
import { isChop } from '../../engine/compare';
import { currentTop } from '../../engine/game';
import type { Rng } from '../../engine/rng';
import type { Move } from '../../engine/types';
import { type PlayerView, legalPlays } from '../../engine/view';
import type { Reason } from '../types';

/** Tập sự: chọn nước hợp lệ ngẫu nhiên, thiên về bài nhỏ; đôi khi quên chặt; không đếm bài. */
export function decideNovice(v: PlayerView, rng: Rng): { move: Move; combo: Combo | null; reasons: Reason[] } {
  const top = currentTop(v);
  const plays = legalPlays(v.hand, top ? top.combo : null, v.requiredCard);
  if (!plays.length) return { move: { type: 'pass' }, combo: null, reasons: [{ t: 'passNoBeat' }] };

  if (top) {
    const chops = plays.filter((c) => isChop(c, top.combo));
    const normal = plays.filter((c) => !isChop(c, top.combo));
    if (!normal.length && chops.length && rng() < 0.5) {
      return { move: { type: 'pass' }, combo: null, reasons: [{ t: 'forgotChop' }] };
    }
    if (rng() < 0.22) return { move: { type: 'pass' }, combo: null, reasons: [{ t: 'passKeep', best: null }] };
  }

  // Trọng số: thiên về bài nhỏ; hạn chế heo và hàng.
  const weights = plays.map((c) => {
    let w = 1 / (1 + rankOf(c.top)) ** 1.3;
    if (isTwos(c)) w *= 0.25;
    if (isBomb(c)) w *= 0.3;
    if (!top && c.type === 'single') w *= 1.6;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let x = rng() * total;
  let pickIdx = 0;
  for (let i = 0; i < plays.length; i++) {
    x -= weights[i];
    if (x <= 0) {
      pickIdx = i;
      break;
    }
  }
  const c = plays[pickIdx];
  return { move: { type: 'play', cards: c.cards }, combo: c, reasons: [{ t: 'random' }] };
}
