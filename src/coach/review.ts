import { describeMove, explainReasons } from '../ai/explain';
import { decideHard } from '../ai/bots/hard';
import { type Card, sortCards } from '../engine/cards';
import { parseCombo } from '../engine/combos';
import { applyMove, createGameFromHands } from '../engine/game';
import { type GameState, type Move, type PlayerId } from '../engine/types';
import { toPlayerView } from '../engine/view';
import type { GameRecord, MoveEvaluation } from '../store/statsStore';
import { GRADE_LABELS, evaluateHumanMove, evaluateHumanMoveSync } from './moveRating';

export interface TimelineFrame {
  index: number;
  actor: PlayerId | null;
  move: Move | null;
  text: string;
  chop: boolean;
  reasons: string[];
  plan?: string;
  evaluation?: MoveEvaluation;
  state: GameState;
}

export interface TurningMoment {
  moveIndex: number;
  title: string;
  detail: string;
  swing: number;
}

/** Dựng lại dòng thời gian từng nước đi với toàn bộ bài 4 nhà mở ngửa. */
export function buildTimeline(rec: GameRecord): TimelineFrame[] {
  const start = createGameFromHands({
    rules: rec.rules,
    seed: rec.seed,
    isFirstGame: rec.result.instantWin ? false : rec.history.some((h) => h.kind === 'play' && h.cards.includes(0)) || true,
    hands: rec.initialHands,
  });

  // Khôi phục đúng turn ban đầu từ nước đi đầu tiên trong history nếu không phải ván đầu
  const firstAction = rec.history.find((h) => h.kind === 'play' || h.kind === 'pass');
  let cur: GameState = start;
  if (firstAction && firstAction.kind === 'play' && cur.turn !== firstAction.player) {
    cur = createGameFromHands({
      rules: rec.rules,
      seed: rec.seed,
      isFirstGame: false,
      previousWinner: firstAction.player,
      hands: rec.initialHands,
    });
  }

  const evalByIdx = new Map<number, MoveEvaluation>();
  for (const e of rec.evaluations) evalByIdx.set(e.moveIndex, e);

  const frames: TimelineFrame[] = [
    {
      index: 0,
      actor: null,
      move: null,
      text: 'Chia bài đầu ván',
      chop: false,
      reasons: [],
      state: cur,
    },
  ];

  let moveIdx = 0;
  for (const h of rec.history) {
    if (h.kind !== 'play' && h.kind !== 'pass') continue;
    const move: Move = h.kind === 'pass' ? { type: 'pass' } : { type: 'play', cards: sortCards(h.cards) };
    const viewBefore = toPlayerView(cur, h.player);
    let saved = rec.moveReasons[moveIdx];
    if (!saved && h.player !== 0) {
      const hd = decideHard(viewBefore, 'balanced');
      saved = { reasons: explainReasons(hd.reasons, (p) => rec.names[p] ?? `Người ${p + 1}`), plan: undefined };
    }
    const combo = move.type === 'play' ? parseCombo(move.cards) : null;
    const who = rec.names[h.player] ?? `Người ${h.player + 1}`;
    const text = `${who} ${describeMove(move, combo)}${h.auto ? ' (hết giờ)' : ''}`;

    let next: GameState;
    try {
      next = applyMove(cur, h.player, move, { auto: h.auto });
    } catch {
      break;
    }

    frames.push({
      index: moveIdx + 1,
      actor: h.player,
      move,
      text,
      chop: h.kind === 'play' && h.chop,
      reasons: saved?.reasons ?? [],
      plan: saved?.plan,
      evaluation: evalByIdx.get(moveIdx),
      state: next,
    });
    cur = next;
    moveIdx++;
  }

  return frames;
}

/** Chấm bổ sung các nước đi của bạn nếu ván chơi ở chế độ Chơi nhanh. */
export async function evaluateRecordMoves(rec: GameRecord): Promise<{ evaluations: MoveEvaluation[]; accuracy: number }> {
  const existing = new Map<number, MoveEvaluation>();
  for (const e of rec.evaluations) existing.set(e.moveIndex, e);

  const frames = buildTimeline(rec);
  const out: MoveEvaluation[] = [];

  for (let i = 1; i < frames.length; i++) {
    const f = frames[i];
    if (f.actor !== 0 || !f.move) continue;
    const moveIndex = i - 1;
    const cached = existing.get(moveIndex);
    if (cached) {
      out.push(cached);
      continue;
    }
    const prevState = frames[i - 1].state;
    const viewBefore = toPlayerView(prevState, 0);
    const ev = await evaluateHumanMove(viewBefore, f.move, moveIndex, { names: rec.names, samples: 24, budgetMs: 280 });
    out.push(ev);
  }

  const pts = { best: 100, good: 95, ok: 80, inaccurate: 55, blunder: 20 } as const;
  const accuracy = out.length ? Math.round(out.reduce((a, e) => a + pts[e.grade], 0) / out.length) : 100;
  return { evaluations: out, accuracy };
}

export function evaluateRecordMovesSync(rec: GameRecord): { evaluations: MoveEvaluation[]; accuracy: number } {
  const frames = buildTimeline(rec);
  const out: MoveEvaluation[] = [];
  for (let i = 1; i < frames.length; i++) {
    const f = frames[i];
    if (f.actor !== 0 || !f.move) continue;
    const ev = evaluateHumanMoveSync(toPlayerView(frames[i - 1].state, 0), f.move, i - 1, { names: rec.names, samples: 16 });
    out.push(ev);
  }
  const pts = { best: 100, good: 95, ok: 80, inaccurate: 55, blunder: 20 } as const;
  const accuracy = out.length ? Math.round(out.reduce((a, e) => a + pts[e.grade], 0) / out.length) : 100;
  return { evaluations: out, accuracy };
}

/** Rút ra tối đa 3 khoảnh khắc quyết định của ván. */
export function findTurningMoments(frames: readonly TimelineFrame[], evals: readonly MoveEvaluation[]): TurningMoment[] {
  const moments: TurningMoment[] = [];
  const evalMap = new Map<number, MoveEvaluation>(evals.map((e) => [e.moveIndex, e]));

  for (let i = 1; i < frames.length; i++) {
    const f = frames[i];
    const moveIdx = i - 1;
    const ev = evalMap.get(moveIdx);
    if (f.chop) {
      moments.push({ moveIndex: i, title: `Pha chặt: ${f.text}`, detail: 'Chặt heo/hàng làm xoay chuyển quyền kiểm soát và vàng.', swing: 0.4 });
    } else if (ev && (ev.grade === 'blunder' || ev.grade === 'inaccurate')) {
      moments.push({
        moveIndex: i,
        title: `${GRADE_LABELS[ev.grade].label}: ${f.text}`,
        detail: ev.reason,
        swing: ev.winRateDiff,
      });
    } else if (ev && ev.grade === 'best' && ev.winRateDiff === 0 && ev.bestWinRate >= 0.75) {
      moments.push({
        moveIndex: i,
        title: `Nước chuẩn: ${f.text}`,
        detail: ev.reason,
        swing: 0.15,
      });
    }
  }

  return moments.sort((a, b) => b.swing - a.swing).slice(0, 3);
}

export function reviewSummaryAdvice(accuracy: number, evals: readonly MoveEvaluation[]): string {
  const mistakes = evals.filter((e) => e.grade === 'inaccurate' || e.grade === 'blunder');
  if (accuracy >= 92 && mistakes.length === 0) {
    return 'Ván đánh rất chắc tay! Bạn giữ bài tốt, xả rác hợp lý và chọn đúng thời điểm giành vòng.';
  }
  const topTag = mistakes.find((m) => m.mistakeTag)?.mistakeTag;
  if (topTag) {
    return `Độ chính xác ${accuracy}%. Điểm cần cải thiện chính ở ván này: "${topTag}" — hãy xem lại các khoảnh khắc bên dưới.`;
  }
  return `Độ chính xác ${accuracy}%. Hãy chú ý hơn tới việc giữ quân kiểm soát và tận dụng quyền dẫn vòng.`;
}

export function cardsLeftAtFrame(f: TimelineFrame, p: PlayerId): Card[] {
  return f.state.hands[p] ?? [];
}
