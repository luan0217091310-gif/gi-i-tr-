import { useEffect, useMemo, useState } from 'react';
import { GRADE_LABELS } from '../../coach/moveRating';
import { buildTimeline, evaluateRecordMoves, findTurningMoments, reviewSummaryAdvice } from '../../coach/review';
import { currentTop } from '../../engine/game';
import { useApp } from '../../store/appStore';
import { useTienLen } from '../../store/gameStore';
import { useSettings } from '../../store/settingsStore';
import { useStats } from '../../store/statsStore';
import { CardFace } from '../components/Card';
import { DISCLAIMER } from '../components/Dialog';

/** Màn hình Xem lại ván: mở bài 4 nhà từng nước, chấm nước, 3 khoảnh khắc quyết định, độ chính xác. */
export function ReviewScreen() {
  const go = useApp((s) => s.go);
  const param = useApp((s) => s.param);
  const fourColor = useSettings((s) => s.fourColor);
  const records = useStats((s) => s.records);
  const updateRecordReview = useStats((s) => s.updateRecordReview);
  const hasActiveTable = useTienLen((s) => s.config !== null);

  const rec = useMemo(() => records.find((r) => r.id === param) ?? records[0] ?? null, [records, param]);
  const [step, setStep] = useState(0);
  const [grading, setGrading] = useState(false);

  useEffect(() => {
    setStep(0);
  }, [rec?.id]);

  useEffect(() => {
    if (!rec || rec.accuracy !== null) return;
    let cancelled = false;
    setGrading(true);
    void evaluateRecordMoves(rec)
      .then(({ evaluations, accuracy }) => {
        if (!cancelled) updateRecordReview(rec.id, evaluations, accuracy);
      })
      .finally(() => {
        if (!cancelled) setGrading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rec, updateRecordReview]);

  const frames = useMemo(() => (rec ? buildTimeline(rec) : []), [rec]);
  const moments = useMemo(() => (rec ? findTurningMoments(frames, rec.evaluations) : []), [rec, frames]);
  const frame = frames[Math.min(step, Math.max(0, frames.length - 1))] ?? null;

  const evalByMoveIdx = useMemo(() => {
    const m = new Map<number, (typeof rec)['evaluations'][number]>();
    if (rec) for (const e of rec.evaluations) m.set(e.moveIndex, e);
    return m;
  }, [rec]);

  const goBack = () => go(hasActiveTable ? 'tienlen' : 'stats');

  if (!rec || !frame) {
    return (
      <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#12402d_0%,#071a12_70%)] p-4">
        <button type="button" className="btn-secondary min-h-[44px] rounded-full px-4 font-bold" onClick={goBack}>
          ← Quay lại
        </button>
        <p className="mt-6 text-center text-slate-300">Chưa có dữ liệu ván nào để xem lại.</p>
      </div>
    );
  }

  const top = currentTop(frame.state);
  const curEval = frame.index > 0 ? evalByMoveIdx.get(frame.index - 1) : undefined;
  const accuracy = rec.accuracy;

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#12402d_0%,#071a12_70%)] scroll-thin">
      <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-amber-300/20 bg-black/40 px-3 py-2 backdrop-blur">
        <div className="flex items-center gap-2">
          <button type="button" className="btn-secondary min-h-[44px] rounded-full px-4 font-bold" onClick={goBack}>
            ← Quay lại
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-amber-300 sm:text-xl">Xem lại ván</h1>
            <div className="text-xs text-slate-300">Seed #{rec.seed} · {frames.length - 1} nước</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {grading ? (
            <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-200">Đang chấm nước đi…</span>
          ) : (
            accuracy !== null && (
              <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-sm font-extrabold text-emerald-300">
                Độ chính xác: {accuracy}%
              </span>
            )
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-3 py-4">
        {/* Lời khuyên tổng kết */}
        {accuracy !== null && (
          <div className="rounded-2xl border border-amber-300/30 bg-black/35 p-3 text-sm text-amber-100">
            <b className="text-amber-300">Nhận xét HLV:</b> {reviewSummaryAdvice(accuracy, rec.evaluations)}
          </div>
        )}

        {/* Thanh tua */}
        <section className="rounded-2xl bg-black/35 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button type="button" className="btn-secondary min-h-[38px] rounded-lg px-2.5 text-xs font-bold" onClick={() => setStep(0)} disabled={step === 0}>
                ⏮
              </button>
              <button type="button" className="btn-secondary min-h-[38px] rounded-lg px-3 text-xs font-bold" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
                ◀ Trước
              </button>
              <button
                type="button"
                className="btn-primary min-h-[38px] rounded-lg px-3 text-xs font-extrabold"
                onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))}
                disabled={step >= frames.length - 1}
              >
                Sau ▶
              </button>
              <button
                type="button"
                className="btn-secondary min-h-[38px] rounded-lg px-2.5 text-xs font-bold"
                onClick={() => setStep(frames.length - 1)}
                disabled={step >= frames.length - 1}
              >
                ⏭
              </button>
            </div>
            <div className="text-sm font-bold text-amber-200">
              Nước {step}/{frames.length - 1}: <span className="text-white">{frame.text}</span>
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(0, frames.length - 1)}
            value={step}
            onChange={(e) => setStep(Number(e.target.value))}
            className="w-full accent-amber-400"
            aria-label="Thanh tua nước đi"
          />

          {curEval && (
            <div className="rounded-xl bg-white/5 p-2.5 text-xs">
              <span className={`mr-2 inline-block rounded-full px-2 py-0.5 font-extrabold ${GRADE_LABELS[curEval.grade].cls}`}>
                {GRADE_LABELS[curEval.grade].label}
              </span>
              <span className="text-slate-100">{curEval.reason}</span>
            </div>
          )}

          {frame.reasons.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-xs text-emerald-200">
              {frame.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
        </section>

        {/* Mở bài 4 nhà tại nước hiện tại */}
        <section className="felt wood-rim rounded-3xl p-4 space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {rec.names.map((nm, p) => (
              <div key={p} className={`rounded-2xl bg-black/45 p-2.5 ${p === 0 ? 'ring-1 ring-amber-300/60' : ''}`}>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                  <span className="text-amber-200">{nm}</span>
                  <span className="text-slate-300">{frame.state.hands[p].length} lá</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {frame.state.hands[p].map((c) => (
                    <div key={c} className="h-14 w-10">
                      <CardFace card={c} fourColor={fourColor} />
                    </div>
                  ))}
                  {frame.state.hands[p].length === 0 && <span className="text-xs text-emerald-300 font-bold">Đã hết bài</span>}
                </div>
              </div>
            ))}
          </div>

          <div className="flex min-h-[76px] flex-col items-center justify-center rounded-2xl bg-black/25 p-2.5">
            {top ? (
              <>
                <div className="mb-1 text-xs font-semibold text-amber-200">Trên bàn ({rec.names[top.player]}):</div>
                <div className="flex gap-1">
                  {top.combo.cards.map((c) => (
                    <div key={c} className="h-16 w-11">
                      <CardFace card={c} fourColor={fourColor} />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-xs text-white/60">Bàn trống (đầu vòng mới)</div>
            )}
          </div>
        </section>

        {/* 3 khoảnh khắc quyết định & dòng thời gian */}
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl bg-black/30 p-3 ring-1 ring-white/10 space-y-2">
            <h2 className="font-extrabold text-amber-300">3 khoảnh khắc quyết định</h2>
            {moments.length === 0 && <p className="text-xs text-slate-400">Ván đánh ổn định, không có sai lầm hay chặt lớn.</p>}
            {moments.map((m) => (
              <button
                key={m.moveIndex}
                type="button"
                onClick={() => setStep(m.moveIndex)}
                className="w-full rounded-xl bg-white/5 p-2.5 text-left text-xs transition hover:bg-white/15"
              >
                <div className="font-bold text-amber-200">Nước #{m.moveIndex}: {m.title}</div>
                <div className="mt-0.5 text-slate-300">{m.detail}</div>
              </button>
            ))}
          </section>

          <section className="rounded-2xl bg-black/30 p-3 ring-1 ring-white/10">
            <h2 className="mb-2 font-extrabold text-amber-300">Dòng thời gian từng nước</h2>
            <div className="max-h-60 space-y-1 overflow-y-auto pr-1 text-xs scroll-thin">
              {frames.map((f) => {
                const ev = f.index > 0 ? evalByMoveIdx.get(f.index - 1) : undefined;
                return (
                  <button
                    key={f.index}
                    type="button"
                    onClick={() => setStep(f.index)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left ${
                      step === f.index ? 'bg-amber-400/25 ring-1 ring-amber-300' : 'bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <span className="truncate">
                      <b className="text-slate-400">#{f.index}</b> {f.text}
                    </span>
                    {ev && <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${GRADE_LABELS[ev.grade].cls}`}>{GRADE_LABELS[ev.grade].label}</span>}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <footer className="pb-4 text-center text-sm text-white/60">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}
