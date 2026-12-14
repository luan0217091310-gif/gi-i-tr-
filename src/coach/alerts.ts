import { analyzeHand } from '../ai/handAnalyzer';
import { bombsPossible, isMaster, makeStrengthCtx } from '../ai/strength';
import { RANK_ACE, RANK_TWO, cardLabel, fullDeck, isRed, rankOf } from '../engine/cards';
import { comboName, isBomb } from '../engine/combos';
import { orderAfter } from '../engine/scoring';
import type { PlayerView } from '../engine/view';

export interface CoachAlert {
  id: string;
  severity: 'warn' | 'info' | 'good';
  text: string;
}

/**
 * Cảnh báo tình huống từ góc nhìn của người chơi (CHỈ nhận PlayerView).
 */
export function getAlerts(view: PlayerView, names: string[]): CoachAlert[] {
  const alerts: CoachAlert[] = [];
  const seen = new Set<number>([...view.hand, ...view.played]);
  const unseen = fullDeck().filter((c) => !seen.has(c));
  const ctx = makeStrengthCtx(unseen);

  // 1. Đối thủ báo 1 lá hoặc còn 2 lá
  const baoPlayers: string[] = [];
  const twoLeftPlayers: string[] = [];
  for (const p of orderAfter(view.n, view.me, view.rules.direction)) {
    if (view.out[p]) continue;
    const cnt = view.handCounts[p];
    const who = names[p] ?? `Người ${p + 1}`;
    if (cnt === 1) baoPlayers.push(who);
    else if (cnt === 2) twoLeftPlayers.push(who);
  }
  if (baoPlayers.length) {
    alerts.push({
      id: 'bao',
      severity: 'warn',
      text: `${baoPlayers.join(', ')} đang báo 1 lá — đừng đánh rác nhỏ!`,
    });
  } else if (twoLeftPlayers.length) {
    alerts.push({
      id: 'two-left',
      severity: 'info',
      text: `${twoLeftPlayers.join(', ')} chỉ còn 2 lá — cẩn thận khi đánh đôi nhỏ.`,
    });
  }

  // 2. Đếm heo còn chưa ra
  const unseenTwos = unseen.filter((c) => rankOf(c) === RANK_TWO);
  const unseenRedTwos = unseenTwos.filter((c) => isRed(c)).length;
  const unseenBlackTwos = unseenTwos.length - unseenRedTwos;
  if (unseenTwos.length === 0 && view.hand.some((c) => rankOf(c) === RANK_ACE)) {
    alerts.push({
      id: 'no-twos-left',
      severity: 'good',
      text: 'Heo đã ra hết (hoặc nằm trên tay bạn) — lá A rất có giá trị!',
    });
  } else if (unseenTwos.length > 0 && view.played.length > 0) {
    const parts: string[] = [];
    if (unseenRedTwos) parts.push(`${unseenRedTwos} heo đỏ`);
    if (unseenBlackTwos) parts.push(`${unseenBlackTwos} heo đen`);
    alerts.push({
      id: 'unseen-twos',
      severity: 'info',
      text: `Ngoài bàn còn ${parts.join(' và ')} chưa ra.`,
    });
  }

  // 3. Quân cái & hàng trên tay
  const analysis = analyzeHand(view.hand);
  const masters = analysis.groups.filter((g) => isMaster(g.combo, ctx) && !isBomb(g.combo));
  if (masters.length) {
    const topMaster = masters[masters.length - 1].combo;
    const riskBomb = rankOf(topMaster.top) === RANK_TWO && bombsPossible(ctx.unseenCounts) && view.handCounts.some((c, i) => i !== view.me && c >= 4);
    alerts.push({
      id: 'master',
      severity: 'good',
      text: `${comboName(topMaster)} của bạn đang là quân cái${riskBomb ? ' (nhưng vẫn có thể còn hàng chặt!)' : '!'}` ,
    });
  }

  const myBombs = analysis.groups.filter((g) => isBomb(g.combo));
  if (myBombs.length && unseenTwos.length > 0) {
    alerts.push({
      id: 'bomb-ready',
      severity: 'good',
      text: `Bạn có ${myBombs.map((b) => comboName(b.combo)).join(', ')} — rình chặt heo hoặc giành vòng cuối.`,
    });
  }

  // 4. Nước đầu 3♠
  if (view.requiredCard !== null && view.turn === view.me) {
    alerts.push({
      id: 'req-card',
      severity: 'info',
      text: `Nước đầu bàn phải chứa ${cardLabel(view.requiredCard)} — ưu tiên ghép sảnh hoặc đôi để xả nhiều lá.`,
    });
  }

  return alerts;
}
