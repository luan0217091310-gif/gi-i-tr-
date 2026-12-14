import { useMemo } from 'react';
import { analyzeHand } from '../../ai/handAnalyzer';
import { type CoachAlert, getAlerts } from '../../coach/alerts';
import type { CoachHint } from '../../coach/hint';
import { GRADE_LABELS } from '../../coach/moveRating';
import { cardLabel } from '../../engine/cards';
import { comboName } from '../../engine/combos';
import { toPlayerView } from '../../engine/view';
import { type LogEntry, useTienLen } from '../../store/gameStore';
import { useSettings } from '../../store/settingsStore';
import type { MoveEvaluation } from '../../store/statsStore';
import { pct } from '../format';
import { CardTracker } from './CardTracker';

export type CoachTab = 'hint' | 'analyze' | 'tracker' | 'log';

const GROUP_STYLE: Record<string, string> = {
  single: 'border-slate-400/50 bg-slate-700/40 text-slate-100',
  pair: 'border-sky-400/60 bg-sky-700/35 text-sky-100',
  triple: 'border-violet-400/60 bg-violet-700/35 text-violet-100',
  straight: 'border-emerald-400/60 bg-emerald-700/35 text-emerald-100',
  quad: 'border-amber-400/80 bg-amber-600/35 text-amber-100',
  pairSeq: 'border-rose-400/80 bg-rose-600/35 text-rose-100',
};

const ALERT_STYLE: Record<CoachAlert['severity'], string> = {
  warn: 'border-red-400/60 bg-red-950/50 text-red-100',
  info: 'border-sky-400/40 bg-sky-950/40 text-sky-100',
  good: 'border-emerald-400/50 bg-emerald-950/40 text-emerald-100',
};

/** Bảng HLV: Gợi ý · Phân tích · Theo dõi bài · Nhật ký. */
export function CoachPanel({
  tab,
  onTab,
  hint,
  hintLoading,
  onRequestHint,
  onApplyHintMove,
  onClose,
}: {
  tab: CoachTab;
  onTab: (t: CoachTab) => void;
  hint: CoachHint | null;
  hintLoading: boolean;
  onRequestHint: () => void;
  onApplyHintMove: (cards: number[]) => void;
  onClose: () => void;
}) {
  const st = useTienLen();
  const settings = useSettings();
  const { game, seats, config, log, lastMoveRating } = st;
  const names = seats.map((s) => (s.isHuman ? 'Bạn' : s.name));
  const isPractice = config?.mode === 'practice';
  const revealLogReasons = isPractice ? settings.showBotThinking : game?.phase === 'ended';

  const view = useMemo(() => (game ? toPlayerView(game, 0) : null), [game]);
  const analysis = useMemo(() => (game ? analyzeHand(game.hands[0]) : null), [game]);
  const alerts = useMemo(() => (view ? getAlerts(view, names) : []), [view, names]);

  const tabs: { id: CoachTab; label: string }[] = [
    ...(isPractice ? [{ id: 'hint' as const, label: 'Gợi ý' }] : []),
    { id: 'analyze', label: 'Phân tích' },
    ...(settings.showTracker ? [{ id: 'tracker' as const, label: 'Theo dõi' }] : []),
    { id: 'log', label: 'Nhật ký' },
  ];

  const activeTab = tabs.some((t) => t.id === tab) ? tab : tabs[0]?.id ?? 'log';

  return (
    <aside className="panel flex h-full w-full flex-col rounded-2xl p-3 text-xs">
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
        <span className="font-extrabold text-amber-300">{isPractice ? 'Huấn luyện viên' : 'Bảng thông tin'}</span>
        <button type="button" onClick={onClose} className="btn-secondary h-8 w-8 rounded-full text-sm font-bold" aria-label="Đóng bảng HLV">
          ×
        </button>
      </div>

      <div className="mb-2 flex gap-1 rounded-xl bg-black/40 p-0.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onTab(t.id)}
            className={`min-h-[30px] flex-1 rounded-lg px-1.5 text-[11px] font-bold transition ${
              activeTab === t.id ? 'bg-amber-400 text-amber-950' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1 scroll-thin">
        {activeTab === 'hint' && isPractice && (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={!game || game.phase !== 'playing' || game.turn !== 0 || hintLoading}
              onClick={onRequestHint}
              className="btn-primary min-h-[38px] w-full rounded-xl text-xs font-extrabold disabled:opacity-50"
            >
              {hintLoading ? 'Đang tính phương án tốt nhất…' : 'Tính gợi ý cho lượt này'}
            </button>

            {hint && (
              <div className="space-y-2 rounded-xl bg-white/5 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-amber-300">Đề xuất hàng đầu</span>
                  {hint.winRate !== undefined && Number.isFinite(hint.winRate) && (
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-bold text-emerald-300" title="Ước lượng từ mô phỏng Monte Carlo trên thông tin công khai">
                      Ước lượng thắng ~{pct(hint.winRate)}
                    </span>
                  )}
                </div>
                {hint.reasons.map((r, i) => (
                  <p key={i} className="text-slate-100">
                    • {r}
                  </p>
                ))}
                {hint.alternatives.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="text-[11px] font-bold text-slate-300">Top {hint.alternatives.length} phương án:</div>
                    {hint.alternatives.map((alt, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 rounded-lg bg-black/35 px-2 py-1.5">
                        <span className="font-semibold text-white">
                          {i + 1}. {alt.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {alt.winRate !== undefined && <span className="text-[11px] text-amber-200">{pct(alt.winRate)}</span>}
                          {alt.move.type === 'play' && game?.turn === 0 && (
                            <button
                              type="button"
                              onClick={() => onApplyHintMove(alt.move.type === 'play' ? alt.move.cards : [])}
                              className="btn-secondary rounded px-1.5 py-0.5 text-[10px] font-bold"
                            >
                              Chọn
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {lastMoveRating && <RatingCard rating={lastMoveRating} />}
          </div>
        )}

        {activeTab === 'analyze' && game && analysis && (
          <div className="space-y-2.5">
            {alerts.length > 0 && (
              <div className="space-y-1">
                <div className="font-bold text-amber-200">Cảnh báo tình huống</div>
                {alerts.map((a) => (
                  <div key={a.id} className={`rounded-lg border px-2 py-1.5 text-[11px] ${ALERT_STYLE[a.severity]}`}>
                    {a.text}
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-xl bg-white/5 p-2.5">
              <div className="mb-1.5 flex items-center justify-between font-bold text-amber-200">
                <span>Xếp bài tối ưu ({analysis.groups.length} bộ)</span>
                <span className="text-[11px] text-slate-300">
                  {analysis.turnsToFinish <= 3 ? 'Bài rất thoáng' : analysis.weak.length >= 4 ? 'Nhiều rác cần xả' : 'Cân bằng'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {analysis.groups.map((g, i) => (
                  <span key={i} className={`rounded-lg border px-1.5 py-1 text-[11px] font-semibold ${GROUP_STYLE[g.combo.type] ?? ''}`}>
                    {comboName(g.combo)}
                  </span>
                ))}
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-1 border-t border-white/10 pt-2 text-[11px]">
                <dt className="text-slate-300">Ước lượng số lượt về</dt>
                <dd className="text-right font-bold">{analysis.turnsToFinish}</dd>
                <dt className="text-slate-300">Quân kiểm soát</dt>
                <dd className="text-right font-bold text-emerald-300">{analysis.controls.length}</dd>
                <dt className="text-slate-300">Rác yếu cần xả</dt>
                <dd className="text-right font-bold text-amber-200">
                  {analysis.trash.length ? analysis.trash.map(cardLabel).join(', ') : 'Không có'}
                </dd>
              </dl>
            </div>
          </div>
        )}

        {activeTab === 'tracker' && view && <CardTracker hand={view.hand} played={view.played} />}

        {activeTab === 'log' && (
          <div className="space-y-1.5">
            {log.length === 0 && <div className="py-4 text-center text-white/50">Chưa có nước đi nào.</div>}
            {[...log].reverse().map((entry: LogEntry) => (
              <div key={entry.id} className="rounded-lg bg-white/5 p-2">
                <div className={`font-bold ${entry.kind === 'chop' ? 'text-red-300' : entry.kind === 'end' ? 'text-amber-300' : 'text-slate-100'}`}>
                  {entry.text}
                </div>
                {revealLogReasons && entry.reasons.length > 0 && (
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-emerald-200/90">
                    {entry.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
                {revealLogReasons && entry.plan && <div className="mt-1 text-[10px] text-slate-400">Xếp bài: {entry.plan}</div>}
              </div>
            ))}
            {!isPractice && game?.phase === 'playing' && (
              <div className="rounded-lg bg-black/40 p-2 text-[11px] text-slate-400">
                Trong chế độ Chơi nhanh, lý do của máy được ẩn đến hết ván để không lộ thông tin.
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function RatingCard({ rating }: { rating: MoveEvaluation }) {
  const meta = GRADE_LABELS[rating.grade];
  return (
    <div className="rounded-xl border border-white/15 bg-black/35 p-2.5">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-300">Chấm nước vừa đi</span>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${meta.cls}`}>{meta.label}</span>
      </div>
      <p className="text-[11px] text-slate-100">{rating.reason}</p>
    </div>
  );
}
