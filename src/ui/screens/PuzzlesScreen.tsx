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
import { AppShell, PageTitle } from '../kit/AppShell';
import { Icon } from '../kit/Icon';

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
    <AppShell active="play">
      <PageTitle
        title={active ? `${active.id}: ${active.title}` : 'Thế bài tàn cuộc'}
        lead={active ? undefined : `${PUZZLES.length} thế bài tàn cuộc để luyện tính nước. Đã giải ${solvedIds.length}/${PUZZLES.length}.`}
        actions={
          <button type="button" className="btn-secondary min-h-[44px] rounded-xl px-4 font-semibold" onClick={() => (active ? setActive(null) : go('lobby'))}>
            <Icon name="back" size={18} />
            {active ? 'Danh sách thế bài' : 'Về sảnh'}
          </button>
        }
      />
      <div>
        {!active || !state ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ngoc/60 bg-then-2 p-3.5">
              <div className="min-w-[200px] flex-1">
                <div className="mb-1 flex items-center justify-between text-xs font-bold">
                  <span className="text-[#f7d98e]">Tiến độ giải thế bài</span>
                  <span className="text-ngoc-sang">
                    {solvedIds.length}/{PUZZLES.length} thế ({Math.round((solvedIds.length / PUZZLES.length) * 100)}%)
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-then-3">
                  <div
                    className="h-full rounded-full bg-vang transition-all"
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
                      filter === val ? 'bg-vang text-then' : 'bg-then-3 text-trung/90 hover:bg-then-4'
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
                    className={`flex flex-col rounded-2xl border p-3.5 text-left transition ${isSolved ? 'border-ngoc/60 bg-ngoc/10 hover:bg-ngoc/15' : 'border-vang/35 bg-then-2 hover:border-vang/60 hover:bg-then'}`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-full bg-vang/15 px-2 py-0.5 font-bold text-vang">{p.id} · {'★'.repeat(p.difficulty)}</span>
                      {isSolved ? (
                        <span className="font-bold text-ngoc-sang">✓ Đã giải</span>
                      ) : (
                        <span className="text-tro">{THEME_LABELS[p.theme] ?? p.theme}</span>
                      )}
                    </div>
                    <div className="text-base font-bold text-trung">{p.title}</div>
                    <div className="mt-1 text-xs text-tro">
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-then-2 px-4 py-2.5 text-sm">
              <div>
                <span className="font-bold text-vang">Mục tiêu: {active.goal}</span>
                <span className="ml-2 text-tro">· Mở toàn bộ bài — mọi đối thủ hợp sức chặn bạn.</span>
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
                  <div key={p} className="rounded-2xl bg-then p-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                      <span className="text-[#f7d98e]">{SEAT_NAMES[p]}</span>
                      {state.trick.passed[p] && <span className="rounded bg-then-4 px-1.5 py-0.5 text-[10px] text-trung/90">đã bỏ</span>}
                      {state.hands[p].length === 0 && <span className="rounded bg-ngoc px-1.5 py-0.5 text-[10px]">Hết</span>}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {state.hands[p].map((c) => (
                        <div key={c} className="h-16 w-11">
                          <CardFace card={c} fourColor={fourColor} />
                        </div>
                      ))}
                      {state.hands[p].length === 0 && <span className="text-xs text-trung/40">Không còn bài</span>}
                    </div>
                  </div>
                ))}
              </div>

              {/* Giữa bàn */}
              <div className="flex min-h-[96px] flex-col items-center justify-center rounded-2xl bg-then-2 p-3">
                {top ? (
                  <>
                    <div className="mb-1 text-xs font-semibold text-[#f7d98e]">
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
                  <div className="text-sm font-semibold text-ngoc-sang/80">Bạn đang dẫn vòng — đánh tự do!</div>
                )}
              </div>

              {/* Bài của bạn */}
              <div className="rounded-2xl bg-then-2 p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-vang">Bài của bạn ({state.hands[0].length} lá)</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={won || !top}
                      onClick={() => playMove({ type: 'pass' })}
                      className="btn-danger min-h-[42px] rounded-xl px-4 text-sm font-bold disabled:opacity-40"
                    >
                      Bỏ lượt
                    </button>
                    <button
                      type="button"
                      disabled={won || selected.length === 0}
                      onClick={() => playMove({ type: 'play', cards: sortCards(selected) })}
                      className="btn-primary min-h-[42px] rounded-xl px-5 text-sm font-bold disabled:opacity-40"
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
                        className={`h-24 w-[68px] rounded-lg transition ${sel ? '-translate-y-2 ring-2 ring-vang/70 shadow-lg' : 'hover:-translate-y-1'}`}
                      >
                        <CardFace card={c} fourColor={fourColor} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {feedback && (
              <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-sm font-semibold ${feedback.ok ? 'border-ngoc/60 bg-ngoc/15 text-ngoc-sang' : 'border-son-sang/60 bg-son/20 text-son-sang'}`}>
                <span>{feedback.text}</span>
                {won && nextPuzzle && (
                  <button type="button" onClick={() => openPuzzle(nextPuzzle)} className="btn-primary min-h-[38px] rounded-xl px-4 text-xs font-bold">
                    Sang {nextPuzzle.id} →
                  </button>
                )}
              </div>
            )}

            {showSolution && solution && (
              <div className="rounded-2xl border border-vang/35 bg-then p-4 text-sm space-y-2">
                <div className="font-bold text-vang">Đáp án từ Solver Minimax</div>
                <p className="text-trung/90">{active.explanation}</p>
                <div className="rounded-xl bg-then p-2.5 text-xs space-y-1">
                  <div className="font-bold text-[#f7d98e]">Các nước mở đầu thắng:</div>
                  <div>
                    {solution.winningMoves.map((m) => describeMove(m, m.type === 'play' ? parseCombo(m.cards) : null)).join(' · ')}
                  </div>
                  <div className="pt-1 font-bold text-[#f7d98e]">Ví dụ chuỗi về Nhất:</div>
                  <div className="text-tro">
                    {solution.solutionLine
                      .map((s) => `${SEAT_NAMES[s.player]} ${describeMove(s.move, s.move.type === 'play' ? parseCombo(s.move.cards) : null)}`)
                      .join(' → ')}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
