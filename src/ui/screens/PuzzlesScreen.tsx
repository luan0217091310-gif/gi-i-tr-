import { useMemo, useState } from 'react';
import { describeMove } from '../../ai/explain';
import { playSfx } from '../../audio/sound';
import puzzlesData from '../../coach/puzzles/puzzles.json';
import { type PuzzleDef, SEAT_NAMES, pickPuzzleDefense, puzzleToState, solveFromState, solvePuzzle } from '../../coach/puzzles/solver';
import { type Card, sortCards } from '../../engine/cards';
import { parseCombo } from '../../engine/combos';
import { applyMove, currentTop, validateMove } from '../../engine/game';
import type { GameState, Move } from '../../engine/types';
import { useApp } from '../../store/appStore';
import { useLearning } from '../../store/learningStore';
import { useSettings } from '../../store/settingsStore';
import { CardFace } from '../components/Card';
import { Confetti } from '../components/Confetti';
import { DISCLAIMER } from '../components/Dialog';

const PUZZLES = puzzlesData as PuzzleDef[];

const THEME_LABELS: Record<string, string> = {
  'tinh-duong-ve': 'Tính đường về',
  'giu-heo-chan-bao': 'Chặn báo',
  'chat-dung-luc': 'Chặt đúng lúc',
  'pha-sanh-hay-giu': 'Xếp & phá bộ',
  'nhuong-vong': 'Nhường vòng',
  'quan-cai': 'Quân cái',
};

export function PuzzlesScreen() {
  const go = useApp((s) => s.go);
  const fourColor = useSettings((s) => s.fourColor);
  const solvedIds = useLearning((s) => s.puzzlesSolved);
  const markSolved = useLearning((s) => s.markPuzzleSolved);
  const [filter, setFilter] = useState<'all' | 'unsolved' | 1 | 2 | 3>('all');
  const [active, setActive] = useState<PuzzleDef | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [selected, setSelected] = useState<Card[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [won, setWon] = useState(false);

  const openPuzzle = (p: PuzzleDef) => {
    setActive(p);
    setState(puzzleToState(p));
    setSelected([]);
    setFeedback(null);
    setShowSolution(false);
    setWon(false);
  };

  const solution = useMemo(() => (active && showSolution ? solvePuzzle(active) : null), [active, showSolution]);
  const filtered = useMemo(
    () =>
      PUZZLES.filter((p) => {
        if (filter === 'unsolved') return !solvedIds.includes(p.id);
        if (typeof filter === 'number') return p.difficulty === filter;
        return true;
      }),
    [filter, solvedIds],
  );
  const nextPuzzle = active ? PUZZLES[PUZZLES.findIndex((x) => x.id === active.id) + 1] ?? null : null;

  const playMove = (move: Move) => {
    if (!active || !state || won || state.turn !== 0) return;
    const err = validateMove(state, 0, move);
    if (err) {
      setFeedback({ ok: false, text: err });
      return;
    }
    let next = applyMove(state, 0, move);
    const check = solveFromState(next, 120_000);
    if (!check.win) {
      playSfx('lose');
      setFeedback({
        ok: false,
        text: 'Nước này chưa tối ưu — đối thủ hợp sức chặn sẽ về trước! Hãy bấm “Thử lại” hoặc chọn nước khác.',
      });
      return;
    }

    playSfx('play');
    setSelected([]);

    // Cho các đối thủ đi theo phòng thủ mạnh nhất cho tới lượt Bạn hoặc kết thúc
    let guard = 0;
    while (next.phase === 'playing' && next.hands[0].length > 0 && next.turn !== 0 && guard++ < 25) {
      const oppMove = pickPuzzleDefense(next);
      next = applyMove(next, next.turn, oppMove);
    }

    setState(next);
    if (next.hands[0].length === 0 || (next.phase === 'ended' && next.result?.ranking[0] === 0)) {
      playSfx('win');
      setWon(true);
      markSolved(active.id);
      setFeedback({ ok: true, text: `Tuyệt vời! Bạn đã về Nhất! ${active.explanation}` });
    } else {
      setFeedback({ ok: true, text: 'Chính xác! Nước này vẫn giữ chắc đường về Nhất — hãy đi tiếp!' });
    }
  };

  const toggleCard = (c: Card) => {
    playSfx('select');
    setSelected((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const top = state ? currentTop(state) : null;

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#12402d_0%,#071a12_70%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-amber-300/20 bg-black/40 px-3 py-2 backdrop-blur">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-secondary min-h-[44px] rounded-full px-4 font-bold"
            onClick={() => (active ? setActive(null) : go('lobby'))}
          >
            {active ? '← Danh sách thế bài' : '← Sảnh'}
          </button>
          <h1 className="text-lg font-extrabold text-amber-300 sm:text-xl">
            {active ? `${active.id}: ${active.title}` : `Thế bài tàn cuộc (${PUZZLES.length} thế)`}
          </h1>
        </div>
        <span className="rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-emerald-300">
          Đã giải {solvedIds.length}/{PUZZLES.length}
        </span>
      </header>

      <main className="mx-auto max-w-5xl px-3 py-4">
        {!active || !state ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-black/30 p-3.5">
              <div className="min-w-[200px] flex-1">
                <div className="mb-1 flex items-center justify-between text-xs font-bold">
                  <span className="text-amber-200">Tiến độ giải thế bài</span>
                  <span className="text-emerald-300">
                    {solvedIds.length}/{PUZZLES.length} thế ({Math.round((solvedIds.length / PUZZLES.length) * 100)}%)
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all"
                    style={{ width: `${(solvedIds.length / PUZZLES.length) * 100}%` }}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([
                  ['all', 'Tất cả'],
                  ['unsolved', 'Chưa giải'],
                  [1, '★ Cơ bản'],
                  [2, '★★ Trung cấp'],
                  [3, '★★★ Khó'],
                ] as const).map(([val, label]) => (
                  <button
                    key={String(val)}
                    type="button"
                    onClick={() => setFilter(val)}
                    className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition ${
                      filter === val ? 'bg-amber-400 text-amber-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((p) => {
                const isSolved = solvedIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openPuzzle(p)}
                    className={`flex flex-col rounded-2xl border p-3.5 text-left transition ${isSolved ? 'border-emerald-400/45 bg-emerald-950/30 hover:bg-emerald-950/45' : 'border-amber-300/25 bg-black/30 hover:border-amber-300/60 hover:bg-black/45'}`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-bold text-amber-300">{p.id} · {'★'.repeat(p.difficulty)}</span>
                      {isSolved ? (
                        <span className="font-bold text-emerald-300">✓ Đã giải</span>
                      ) : (
                        <span className="text-slate-400">{THEME_LABELS[p.theme] ?? p.theme}</span>
                      )}
                    </div>
                    <div className="text-base font-extrabold text-white">{p.title}</div>
                    <div className="mt-1 text-xs text-slate-300">
                      Mục tiêu: {p.goal} · Tay bạn: {p.hands.me?.length ?? 0} lá
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {won && <Confetti count={24} />}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/35 px-4 py-2.5 text-sm">
              <div>
                <span className="font-bold text-amber-300">Mục tiêu: {active.goal}</span>
                <span className="ml-2 text-slate-300">· Mở toàn bộ bài — mọi đối thủ hợp sức chặn bạn.</span>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => openPuzzle(active)} className="btn-secondary min-h-[38px] rounded-xl px-3 text-xs font-bold">
                  ↺ Thử lại
                </button>
                <button type="button" onClick={() => setShowSolution((v) => !v)} className="btn-secondary min-h-[38px] rounded-xl px-3 text-xs font-bold">
                  {showSolution ? 'Ẩn đáp án' : 'Xem đáp án'}
                </button>
              </div>
            </div>

            {/* Bàn thế bài mở ngửa */}
            <div className="felt wood-rim rounded-3xl p-4 space-y-4">
              {/* 3 đối thủ */}
              <div className="grid gap-3 sm:grid-cols-3">
                {[1, 2, 3].map((p) => (
                  <div key={p} className="rounded-2xl bg-black/40 p-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                      <span className="text-amber-200">{SEAT_NAMES[p]}</span>
                      {state.trick.passed[p] && <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-200">đã bỏ</span>}
                      {state.hands[p].length === 0 && <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px]">Hết</span>}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {state.hands[p].map((c) => (
                        <div key={c} className="h-16 w-11">
                          <CardFace card={c} fourColor={fourColor} />
                        </div>
                      ))}
                      {state.hands[p].length === 0 && <span className="text-xs text-white/40">Không còn bài</span>}
                    </div>
                  </div>
                ))}
              </div>

              {/* Giữa bàn */}
              <div className="flex min-h-[96px] flex-col items-center justify-center rounded-2xl bg-black/25 p-3">
                {top ? (
                  <>
                    <div className="mb-1 text-xs font-semibold text-amber-200">
                      Trên bàn ({SEAT_NAMES[top.player]} đánh):
                    </div>
                    <div className="flex gap-1">
                      {top.combo.cards.map((c) => (
                        <div key={c} className="h-20 w-14">
                          <CardFace card={c} fourColor={fourColor} />
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="text-sm font-semibold text-emerald-100/80">Bạn đang dẫn vòng — đánh tự do!</div>
                )}
              </div>

              {/* Bài của bạn */}
              <div className="rounded-2xl bg-black/35 p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-amber-300">Bài của bạn ({state.hands[0].length} lá)</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={won || !top}
                      onClick={() => playMove({ type: 'pass' })}
                      className="btn-danger min-h-[42px] rounded-xl px-4 text-sm font-extrabold disabled:opacity-40"
                    >
                      Bỏ lượt
                    </button>
                    <button
                      type="button"
                      disabled={won || selected.length === 0}
                      onClick={() => playMove({ type: 'play', cards: sortCards(selected) })}
                      className="btn-primary min-h-[42px] rounded-xl px-5 text-sm font-extrabold disabled:opacity-40"
                    >
                      Đánh
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {state.hands[0].map((c) => {
                    const sel = selected.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        disabled={won}
                        onClick={() => toggleCard(c)}
                        className={`h-24 w-[68px] rounded-lg transition ${sel ? '-translate-y-2 ring-2 ring-amber-300 shadow-lg' : 'hover:-translate-y-1'}`}
                      >
                        <CardFace card={c} fourColor={fourColor} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {feedback && (
              <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-sm font-semibold ${feedback.ok ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-100' : 'border-red-400/50 bg-red-950/60 text-red-100'}`}>
                <span>{feedback.text}</span>
                {won && nextPuzzle && (
                  <button type="button" onClick={() => openPuzzle(nextPuzzle)} className="btn-primary min-h-[38px] rounded-xl px-4 text-xs font-extrabold">
                    Sang {nextPuzzle.id} →
                  </button>
                )}
              </div>
            )}

            {showSolution && solution && (
              <div className="rounded-2xl border border-amber-300/40 bg-black/45 p-4 text-sm space-y-2">
                <div className="font-extrabold text-amber-300">Đáp án từ Solver Minimax</div>
                <p className="text-slate-200">{active.explanation}</p>
                <div className="rounded-xl bg-white/5 p-2.5 text-xs space-y-1">
                  <div className="font-bold text-amber-200">Các nước mở đầu thắng:</div>
                  <div>
                    {solution.winningMoves.map((m) => describeMove(m, m.type === 'play' ? parseCombo(m.cards) : null)).join(' · ')}
                  </div>
                  <div className="pt-1 font-bold text-amber-200">Ví dụ chuỗi về Nhất:</div>
                  <div className="text-slate-300">
                    {solution.solutionLine
                      .map((s) => `${SEAT_NAMES[s.player]} ${describeMove(s.move, s.move.type === 'play' ? parseCombo(s.move.cards) : null)}`)
                      .join(' → ')}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        <footer className="mt-6 pb-4 text-center text-sm text-white/60">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}
