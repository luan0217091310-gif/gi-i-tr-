import { parseCards } from '../../engine/cards';
import { applyMove, createCustomState, currentTop } from '../../engine/game';
import { DEFAULT_RULES } from '../../engine/rules.config';
import type { GameState, Move, PlayerId } from '../../engine/types';
import { legalPlays } from '../../engine/view';

export type PuzzleSeat = 'me' | 'left' | 'top' | 'right';

export interface PuzzleDef {
  id: string;
  title: string;
  theme: string;
  difficulty: 1 | 2 | 3;
  hands: Partial<Record<PuzzleSeat, string[]>>;
  turn: PuzzleSeat;
  currentTrick?: { by: PuzzleSeat; cards: string[] } | null;
  passed?: PuzzleSeat[];
  goal: string;
  explanation: string;
}

const SEAT_ID: Record<PuzzleSeat, PlayerId> = { me: 0, left: 1, top: 2, right: 3 };
export const SEAT_NAMES: Record<PlayerId, string> = { 0: 'Bạn', 1: 'Trái', 2: 'Trên', 3: 'Phải' };

export function puzzleToState(p: PuzzleDef): GameState {
  const hands = (['me', 'left', 'top', 'right'] as PuzzleSeat[]).map((k) => parseCards(p.hands[k] ?? []));
  return createCustomState({
    rules: { ...DEFAULT_RULES, numPlayers: 4, endMode: 'ranking' },
    hands,
    turn: SEAT_ID[p.turn],
    current: p.currentTrick ? { by: SEAT_ID[p.currentTrick.by], cards: parseCards(p.currentTrick.cards) } : null,
    passed: (p.passed ?? []).map((s) => SEAT_ID[s]),
  });
}

function stateKey(s: GameState): string {
  const top = currentTop(s);
  const topStr = top ? `${top.player}:${top.combo.cards.join(',')}` : '-';
  const passStr = s.trick.passed.map((x) => (x ? '1' : '0')).join('');
  const handsStr = s.hands.map((h) => h.join(',')).join('|');
  return `${s.turn}|${s.trick.leader}|${topStr}|${passStr}|${handsStr}`;
}

function stateLegalMoves(s: GameState, p: PlayerId): Move[] {
  const top = currentTop(s);
  const plays = legalPlays(s.hands[p], top ? top.combo : null, s.requiredCard);
  const moves: Move[] = plays.map((c) => ({ type: 'play', cards: c.cards }));
  if (top) moves.push({ type: 'pass' });
  return moves;
}

function orderMoves(p: PlayerId, moves: Move[]): Move[] {
  // Ưu tiên đánh nhiều lá trước (về nhanh hoặc chặn nhanh); bỏ lượt để sau cùng
  return [...moves].sort((a, b) => {
    if (a.type === 'pass' && b.type !== 'pass') return 1;
    if (b.type === 'pass' && a.type !== 'pass') return -1;
    if (a.type === 'play' && b.type === 'play') {
      void p;
      return b.cards.length - a.cards.length || a.cards[a.cards.length - 1] - b.cards[b.cards.length - 1];
    }
    return 0;
  });
}

export interface SolveStep {
  player: PlayerId;
  move: Move;
}

export interface SolveResult {
  solvable: boolean;
  winningMoves: Move[];
  losingMoves: Move[];
  solutionLine: SolveStep[];
  visited: number;
}

/**
 * Minimax giải thế bài tàn cuộc: giả định mọi đối thủ hợp sức chặn bạn.
 * Trả true khi và chỉ khi Bạn chắc chắn về Nhất.
 */
export function solveFromState(start: GameState, maxNodes = 250_000): { win: boolean; bestMove: Move | null; line: SolveStep[]; visited: number } {
  const memo = new Map<string, { win: boolean; bestMove: Move | null }>();
  let visited = 0;

  const search = (s: GameState, depth: number): { win: boolean; bestMove: Move | null } => {
    if (s.hands[0].length === 0) return { win: true, bestMove: null };
    for (let p = 1; p < s.n; p++) {
      if (s.hands[p].length === 0 && s.initialHands[p].length > 0) return { win: false, bestMove: null };
    }
    if (s.phase === 'ended') {
      return { win: s.result?.ranking[0] === 0, bestMove: null };
    }
    const key = stateKey(s);
    const cached = memo.get(key);
    if (cached) return cached;
    if (visited >= maxNodes || depth > 40) return { win: false, bestMove: null };
    visited++;

    const p = s.turn;
    const moves = orderMoves(p, stateLegalMoves(s, p));

    if (p === 0) {
      for (const m of moves) {
        const next = applyMove(s, p, m);
        if (next.hands[0].length === 0 || search(next, depth + 1).win) {
          const res = { win: true, bestMove: m };
          memo.set(key, res);
          return res;
        }
      }
      const res = { win: false, bestMove: null };
      memo.set(key, res);
      return res;
    }

    // Đối thủ hợp sức chặn: chỉ cần 1 nước khiến Bạn thua là thế này thất bại
    for (const m of moves) {
      const next = applyMove(s, p, m);
      if (next.hands[p].length === 0 || !search(next, depth + 1).win) {
        const res = { win: false, bestMove: m };
        memo.set(key, res);
        return res;
      }
    }
    const res = { win: true, bestMove: moves[0] ?? null };
    memo.set(key, res);
    return res;
  };

  const root = search(start, 0);
  const line: SolveStep[] = [];
  if (root.win) {
    let cur = start;
    let guard = 0;
    while (cur.phase === 'playing' && cur.hands[0].length > 0 && guard++ < 25) {
      const r = cur.turn === 0 ? search(cur, 0) : { win: true, bestMove: stateLegalMoves(cur, cur.turn)[0] ?? null };
      const move = cur.turn === 0 ? r.bestMove : orderMoves(cur.turn, stateLegalMoves(cur, cur.turn))[0];
      if (!move) break;
      line.push({ player: cur.turn, move });
      cur = applyMove(cur, cur.turn, move);
    }
  }
  return { ...root, line, visited };
}

/** Kiểm tra toàn bộ nước hợp lệ ở gốc và trả về nước thắng / nước thua + đường thắng. */
export function solvePuzzle(p: PuzzleDef): SolveResult {
  const start = puzzleToState(p);
  const moves = orderMoves(start.turn, stateLegalMoves(start, start.turn));
  const winningMoves: Move[] = [];
  const losingMoves: Move[] = [];
  let firstWinLine: SolveStep[] = [];
  let visited = 0;

  for (const m of moves) {
    const next = applyMove(start, start.turn, m);
    const sub = solveFromState(next);
    visited += sub.visited + 1;
    if (sub.win) {
      winningMoves.push(m);
      if (!firstWinLine.length) firstWinLine = [{ player: start.turn, move: m }, ...sub.line];
    } else {
      losingMoves.push(m);
    }
  }

  return {
    solvable: winningMoves.length > 0,
    winningMoves,
    losingMoves,
    solutionLine: firstWinLine,
    visited,
  };
}

/** Chọn nước phản công mạnh nhất cho máy trong thế bài (tìm nước làm Bạn thua nếu có). */
export function pickPuzzleDefense(s: GameState): Move {
  const moves = orderMoves(s.turn, stateLegalMoves(s, s.turn));
  for (const m of moves) {
    const next = applyMove(s, s.turn, m);
    if (next.hands[s.turn].length === 0) return m;
    if (!solveFromState(next, 80_000).win) return m;
  }
  return moves[0];
}
