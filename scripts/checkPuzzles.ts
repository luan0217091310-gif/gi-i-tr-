import puzzles from '../src/coach/puzzles/puzzles.json';
import { type PuzzleDef, puzzleToState, solvePuzzle } from '../src/coach/puzzles/solver';
import { describeMove } from '../src/ai/explain';
import { parseCombo } from '../src/engine/combos';

let failed = 0;
for (const p of puzzles as PuzzleDef[]) {
  // Kiểm tra không trùng lá bài giữa các người chơi
  const allCards = [...(p.hands.me ?? []), ...(p.hands.left ?? []), ...(p.hands.top ?? []), ...(p.hands.right ?? []), ...(p.currentTrick?.cards ?? [])];
  const uniq = new Set(allCards);
  if (uniq.size !== allCards.length) {
    console.error(`[FAIL] ${p.id}: trùng lá bài!`);
    failed++;
    continue;
  }
  const res = solvePuzzle(p);
  const state = puzzleToState(p);
  void state;
  const winStr = res.winningMoves.map((m) => describeMove(m, m.type === 'play' ? parseCombo(m.cards) : null)).join(' | ');
  const loseCount = res.losingMoves.length;
  const ok = res.solvable && loseCount >= 1;
  if (!ok) failed++;
  console.log(
    `${ok ? '[OK]  ' : '[FAIL]'} ${p.id} (độ khó ${p.difficulty}) · thắng: [${winStr}] · nước sai: ${loseCount} · ${res.visited} trạng thái`,
  );
}

if (failed > 0) {
  console.error(`\nCó ${failed} thế bài không đạt yêu cầu!`);
  process.exit(1);
}
console.log(`\nTất cả ${puzzles.length} thế bài đều có lời giải và có bẫy rõ ràng!`);
