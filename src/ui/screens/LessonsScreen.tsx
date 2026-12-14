import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { playSfx } from '../../audio/sound';
import { type Exercise, LESSONS, type Lesson } from '../../coach/lessons/lessons';
import { parseCard } from '../../engine/cards';
import { useApp } from '../../store/appStore';
import { useLearning } from '../../store/learningStore';
import { useSettings } from '../../store/settingsStore';
import { CardFace } from '../components/Card';
import { DISCLAIMER } from '../components/Dialog';

function ExerciseCard({
  ex,
  idx,
  fourColor,
  onSolved,
}: {
  ex: Exercise;
  idx: number;
  fourColor: boolean;
  onSolved: () => void;
}) {
  const [choice, setChoice] = useState<number | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);

  const checkChoice = (i: number) => {
    if (ex.kind !== 'choice') return;
    setChoice(i);
    const ok = i === ex.correctIndex;
    setChecked(ok);
    playSfx(ok ? 'win' : 'lose');
    if (ok) onSolved();
  };

  const togglePick = (code: string) => {
    setChecked(null);
    playSfx('select');
    setPicked((prev) => (prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code]));
  };

  const checkPick = () => {
    if (ex.kind !== 'pick') return;
    const a = [...picked].sort().join(',');
    const b = [...ex.correctCards].sort().join(',');
    const ok = a === b;
    setChecked(ok);
    playSfx(ok ? 'win' : 'lose');
    if (ok) onSolved();
  };

  return (
    <div className="rounded-2xl border border-white/15 bg-black/30 p-3 space-y-2.5">
      <div className="font-bold text-amber-200">
        Bài tập {idx + 1}: <span className="text-white">{ex.prompt}</span>
      </div>

      {ex.kind === 'choice' && ex.cards && (
        <div className="flex flex-wrap gap-2 py-1">
          {ex.cards.map((c) => (
            <div key={c} className="h-20 w-14">
              <CardFace card={parseCard(c)} fourColor={fourColor} />
            </div>
          ))}
        </div>
      )}

      {ex.kind === 'choice' && (
        <div className="grid gap-2 sm:grid-cols-2">
          {ex.options.map((opt, i) => {
            const isThis = choice === i;
            const cls =
              checked !== null && isThis
                ? i === ex.correctIndex
                  ? 'border-emerald-400 bg-emerald-600/35 text-emerald-100'
                  : 'border-red-400 bg-red-600/35 text-red-100'
                : checked !== null && i === ex.correctIndex
                  ? 'border-emerald-400/70 bg-emerald-700/20'
                  : 'border-white/15 bg-white/5 hover:bg-white/10';
            return (
              <button
                key={i}
                type="button"
                onClick={() => checkChoice(i)}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-sm font-semibold transition ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      )}

      {ex.kind === 'pick' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-2 py-1">
            {ex.hand.map((code) => {
              const sel = picked.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => togglePick(code)}
                  className={`h-24 w-[68px] rounded-lg transition ${sel ? '-translate-y-2 ring-2 ring-amber-300 shadow-lg' : 'hover:-translate-y-1'}`}
                >
                  <CardFace card={parseCard(code)} fourColor={fourColor} />
                </button>
              );
            })}
          </div>
          <button type="button" onClick={checkPick} disabled={picked.length === 0} className="btn-primary min-h-[40px] rounded-xl px-4 text-sm font-extrabold">
            Kiểm tra
          </button>
        </div>
      )}

      {checked !== null && (
        <div className={`rounded-xl px-3 py-2 text-sm ${checked ? 'bg-emerald-500/20 text-emerald-200' : 'bg-red-500/20 text-red-200'}`}>
          <b>{checked ? 'Chính xác!' : 'Chưa đúng.'}</b> {ex.explanation}
        </div>
      )}
    </div>
  );
}

/** Màn hình 10 bài học Tiến Lên Miền Nam. */
export function LessonsScreen() {
  const go = useApp((s) => s.go);
  const fourColor = useSettings((s) => s.fourColor);
  const done = useLearning((s) => s.lessonsDone);
  const markLessonDone = useLearning((s) => s.markLessonDone);
  const [active, setActive] = useState<Lesson | null>(null);
  const [demoIdx, setDemoIdx] = useState(0);
  const [solvedExercises, setSolvedExercises] = useState<Set<number>>(new Set());

  const openLesson = (l: Lesson) => {
    setActive(l);
    setDemoIdx(0);
    setSolvedExercises(new Set());
  };

  const markExSolved = (l: Lesson, idx: number) => {
    const nextSet = new Set(solvedExercises);
    nextSet.add(idx);
    setSolvedExercises(nextSet);
    if (nextSet.size >= l.exercises.length) {
      markLessonDone(l.id);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#12402d_0%,#071a12_70%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-amber-300/20 bg-black/40 px-3 py-2 backdrop-blur">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-secondary min-h-[44px] rounded-full px-4 font-bold"
            onClick={() => (active ? setActive(null) : go('lobby'))}
          >
            {active ? '← Danh sách bài' : '← Sảnh'}
          </button>
          <h1 className="text-lg font-extrabold text-amber-300 sm:text-xl">
            {active ? `Bài ${active.id}: ${active.title}` : 'Bài học Tiến Lên (10 bài)'}
          </h1>
        </div>
        <span className="rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-emerald-300">
          Hoàn thành {done.length}/{LESSONS.length}
        </span>
      </header>

      <main className="mx-auto max-w-4xl px-3 py-4">
        {!active ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-400/30 bg-black/30 p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                <span className="text-amber-200">Tiến độ học Tiến Lên Miền Nam</span>
                <span className="text-emerald-300">{Math.round((done.length / LESSONS.length) * 100)}% ({done.length}/{LESSONS.length} bài)</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all" style={{ width: `${(done.length / LESSONS.length) * 100}%` }} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {LESSONS.map((l) => {
                const isDone = done.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => openLesson(l)}
                    className={`flex flex-col rounded-2xl border p-4 text-left transition ${isDone ? 'border-emerald-400/45 bg-emerald-950/30 hover:bg-emerald-950/45' : 'border-amber-300/25 bg-black/30 hover:border-amber-300/60 hover:bg-black/45'}`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300">Bài {l.id}</span>
                      {isDone ? (
                        <span className="rounded-full bg-emerald-500/25 px-2 py-0.5 text-xs font-bold text-emerald-300">✓ Đã xong</span>
                      ) : (
                        <span className="text-xs text-slate-400">{l.exercises.length} bài tập</span>
                      )}
                    </div>
                    <div className="text-lg font-extrabold text-white">{l.title}</div>
                    <p className="mt-1 text-sm text-slate-300">{l.summary}</p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <section className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/10 space-y-2">
              <p className="text-sm text-amber-100">{active.summary}</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-200">
                {active.points.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </section>

            {/* Minh hoạ động */}
            {active.demoSteps.length > 0 && (
              <section className="rounded-2xl border border-amber-300/30 bg-emerald-950/40 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-bold text-amber-200">Minh hoạ trực quan</span>
                  <div className="flex gap-1.5">
                    {active.demoSteps.map((st, idx) => (
                      <button
                        key={st.label}
                        type="button"
                        onClick={() => setDemoIdx(idx)}
                        className={`min-h-[32px] rounded-lg px-2.5 text-xs font-bold ${demoIdx === idx ? 'bg-amber-400 text-amber-950' : 'bg-white/10 text-white'}`}
                      >
                        Ví dụ {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
                <AnimatePresence mode="wait">
                  {(() => {
                    const step = active.demoSteps[demoIdx] ?? active.demoSteps[0];
                    return (
                      <motion.div
                        key={`${active.id}-${demoIdx}`}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="space-y-2"
                      >
                        <div className="text-sm font-semibold text-white">{step.label}</div>
                        <div className="flex flex-wrap gap-1.5 py-1">
                          {step.cards.map((c, i) => (
                            <motion.div
                              key={`${c}-${i}`}
                              initial={{ scale: 0.7, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              transition={{ delay: i * 0.06 }}
                              className="h-20 w-14"
                            >
                              <CardFace card={parseCard(c)} fourColor={fourColor} />
                            </motion.div>
                          ))}
                        </div>
                        {step.highlight && <div className="text-xs font-bold text-emerald-300">→ {step.highlight}</div>}
                      </motion.div>
                    );
                  })()}
                </AnimatePresence>
              </section>
            )}

            {/* Bài tập chấm ngay */}
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-amber-300">Bài tập thực hành</h2>
              {active.exercises.map((ex, i) => (
                <ExerciseCard
                  key={`${active.id}-${i}`}
                  ex={ex}
                  idx={i}
                  fourColor={fourColor}
                  onSolved={() => markExSolved(active, i)}
                />
              ))}
            </section>

            {done.includes(active.id) && active.id < LESSONS.length && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => openLesson(LESSONS[active.id])}
                  className="btn-primary min-h-[44px] rounded-xl px-5 font-extrabold"
                >
                  Sang bài {active.id + 1} →
                </button>
              </div>
            )}
          </div>
        )}
        <footer className="mt-6 pb-4 text-center text-sm text-white/60">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}
