import { AnimatePresence, motion } from 'framer-motion';
import { useSettings } from '../../store/settingsStore';
import { signedGold } from '../../ui/format';
import { handTotal } from '../engine/cards';
import type { Coup } from '../engine/rules';
import type { BacPhase } from '../store';
import { explainCoup } from '../explain/explainCoup';
import type { CoupRecord } from '../tableLogic';
import { BacCard } from './BacCard';
import { SqueezeCard } from './SqueezeCard';

/** Số lá đã lật của mỗi bên. */
export function revealedCounts(c: Coup, revealed: number): { p: number; b: number } {
  let p = 0;
  let b = 0;
  for (let i = 0; i < Math.min(revealed, c.order.length); i++) {
    if (c.order[i] === 'P') p++;
    else b++;
  }
  return { p, b };
}

const WIN_TEXT = { P: 'CON THẮNG', B: 'CÁI THẮNG', T: 'HÒA' } as const;
const WIN_COLOR = { P: 'from-blue-600 to-blue-800', B: 'from-red-600 to-red-800', T: 'from-emerald-600 to-emerald-800' } as const;

function Side({
  side,
  cards,
  shown,
  total,
  winner,
  done,
  instant,
  dim,
  squeezeIndex,
  onSqueezeReveal,
}: {
  side: 'P' | 'B';
  cards: number[];
  shown: number;
  total: number | null;
  winner: boolean;
  done: boolean;
  instant: boolean;
  dim: boolean;
  squeezeIndex: number | null;
  onSqueezeReveal?: () => void;
}) {
  const fourColor = useSettings((s) => s.fourColor);
  const isP = side === 'P';
  const renderCard = (c: number, i: number, sideways = false) =>
    squeezeIndex === i && onSqueezeReveal ? (
      <SqueezeCard key={`sq-${i}-${c}`} card={c} sideways={sideways} fourColor={fourColor} onReveal={onSqueezeReveal} />
    ) : (
      <BacCard key={`${i}-${c}`} card={c} sideways={sideways} instant={instant} fourColor={fourColor} />
    );

  return (
    <div
      className={`relative flex min-w-0 flex-1 flex-col items-center rounded-2xl border-[3px] px-[1.5cqw] pb-[3cqh] pt-[1cqh] transition-shadow ${
        isP ? 'border-blue-500 bg-blue-950/30' : 'border-red-500 bg-red-950/30'
      } ${winner && done ? (isP ? 'shadow-[0_0_24px_4px_rgba(59,130,246,0.7)]' : 'shadow-[0_0_24px_4px_rgba(239,68,68,0.7)]') : ''}`}
    >
      <div className="flex w-full items-center justify-between">
        <span className={`text-[max(14px,9cqh)] font-extrabold tracking-wider ${isP ? 'text-blue-300' : 'text-red-300'}`}>{isP ? 'CON' : 'CÁI'}</span>
        <span
          className={`grid h-[max(28px,15cqh)] min-w-[max(28px,15cqh)] place-items-center rounded-full px-2 text-[max(16px,10cqh)] font-extrabold ${
            total === null ? 'bg-black/30 text-white/40' : isP ? 'bg-blue-600 text-white' : 'bg-red-600 text-white'
          }`}
          aria-label={`Điểm ${isP ? 'Con' : 'Cái'}`}
        >
          {total ?? '–'}
        </span>
      </div>
      <div className={`mt-[1cqh] flex h-[54cqh] items-center justify-center gap-[1cqw] transition-opacity ${dim ? 'opacity-80' : ''}`}>
        {cards.slice(0, Math.min(2, shown)).map((c, i) => renderCard(c, i, false))}
        {shown < 2 &&
          Array.from({ length: 2 - shown }).map((_, i) => <div key={`e${i}`} className="aspect-[5/7] h-full rounded-lg border-2 border-dashed border-white/15" />)}
        {shown >= 3 && (
          <div className="flex h-full items-center px-[2.2cqh]">
            <div className="h-[72%]">{renderCard(cards[2], 2, true)}</div>
          </div>
        )}
      </div>
    </div>
  );
}

export function DealArea({
  record,
  revealed,
  squeezeWaiting,
  phase,
  countdown,
  win,
  onSkip,
  onSqueezeReveal,
  onExplain,
}: {
  record: CoupRecord | null;
  revealed: number;
  squeezeWaiting?: boolean;
  phase: BacPhase;
  countdown: number | null;
  win: { amount: number; key: number } | null;
  onSkip: () => void;
  onSqueezeReveal?: () => void;
  onExplain?: (r: CoupRecord) => void;
}) {
  const speed = useSettings((s) => s.bacSpeed);
  const reducedMotion = useSettings((s) => s.reducedMotion);
  const showExplain = useSettings((s) => s.bacExplain);
  const c = record?.coup ?? null;
  const exp = showExplain && record && phase !== 'dealing' ? explainCoup(record.coup, record.tableType, record.settlement) : null;
  const done = !!c && (phase !== 'dealing' || (revealed >= c.cardsDealt && !squeezeWaiting));
  const counts = c ? (phase === 'dealing' ? revealedCounts(c, revealed) : { p: c.player.length, b: c.banker.length }) : { p: 0, b: 0 };
  const pointCounts = c && phase === 'dealing' && squeezeWaiting ? revealedCounts(c, Math.max(0, revealed - 1)) : counts;
  const pTotal = c && pointCounts.p > 0 ? handTotal(c.player.slice(0, pointCounts.p)) : null;
  const bTotal = c && pointCounts.b > 0 ? handTotal(c.banker.slice(0, pointCounts.b)) : null;
  const dim = phase === 'betting' && !!c;
  const instant = speed === 'instant' || reducedMotion || phase !== 'dealing';
  const squeezeSide = c && phase === 'dealing' && squeezeWaiting && revealed > 0 ? c.order[revealed - 1] : null;
  const pSqueezeIdx = squeezeSide === 'P' ? counts.p - 1 : null;
  const bSqueezeIdx = squeezeSide === 'B' ? counts.b - 1 : null;

  return (
    <div className="relative h-full w-full [container-type:size]" onClick={phase === 'dealing' ? onSkip : undefined}>
      <div className="flex h-full w-full gap-[2cqw] px-[1cqw] py-[1.5cqh]">
        <Side
          side="P"
          cards={c?.player ?? []}
          shown={counts.p}
          total={pTotal}
          winner={c?.winner === 'P'}
          done={done && phase === 'result'}
          instant={instant}
          dim={dim}
          squeezeIndex={pSqueezeIdx}
          onSqueezeReveal={onSqueezeReveal}
        />
        <Side
          side="B"
          cards={c?.banker ?? []}
          shown={counts.b}
          total={bTotal}
          winner={c?.winner === 'B'}
          done={done && phase === 'result'}
          instant={instant}
          dim={dim}
          squeezeIndex={bSqueezeIdx}
          onSqueezeReveal={onSqueezeReveal}
        />
      </div>

      {dim && (
        <div className="pointer-events-none absolute left-1/2 top-[0.4cqh] z-10 -translate-x-1/2 rounded-full border border-white/20 bg-slate-950/85 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200/90 shadow">
          Ván trước
        </div>
      )}

      {!c && phase === 'betting' && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="rounded-xl bg-black/45 px-4 py-2 text-center text-sm text-white/80">Đặt cược rồi bấm CHIA BÀI</div>
        </div>
      )}

      {phase === 'dealing' && speed !== 'instant' && (
        <div className="pointer-events-none absolute bottom-[1cqh] left-1/2 -translate-x-1/2 rounded-full bg-black/40 px-3 py-0.5 text-[11px] text-white/60">
          {squeezeWaiting ? 'Kéo lá bài để nặn — hoặc chạm vùng trống để mở nhanh' : 'Chạm để lật nhanh'}
        </div>
      )}

      {exp && record && (
        <button
          type="button"
          onClick={() => onExplain?.(record)}
          className="absolute bottom-[0.5cqh] left-1/2 z-20 max-w-[94%] -translate-x-1/2 truncate rounded-full border border-amber-300/30 bg-black/70 px-3 py-0.5 text-[max(10px,5.2cqh)] font-semibold text-amber-100 hover:bg-black/85"
          title="Nhấn để xem giải thích chi tiết ván bài"
        >
          ⓘ {exp.shortLine} · <span className="text-amber-300 underline">Chi tiết</span>
        </button>
      )}

      <AnimatePresence>
        {c && phase === 'result' && (
          <motion.div
            key={record?.id}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            className="pointer-events-none absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 text-center"
          >
            <div className={`rounded-2xl bg-gradient-to-b ${WIN_COLOR[c.winner]} border-2 border-amber-300 px-[3cqw] py-[1.2cqh] shadow-2xl`}>
              <div className="whitespace-nowrap text-[max(16px,10.5cqh)] font-extrabold leading-none text-white text-shadow">{WIN_TEXT[c.winner]}</div>
              <div className="mt-0.5 whitespace-nowrap text-[max(12px,6cqh)] font-bold text-amber-200">
                Con {c.playerTotal} – {c.bankerTotal} Cái{c.natural ? ' · Natural' : ''}
              </div>
            </div>
            {win && (
              <motion.div
                key={win.key}
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.25 }}
                className={`mt-1 inline-block rounded-full px-3 py-0.5 text-[max(13px,7cqh)] font-extrabold shadow-lg ${
                  win.amount > 0 ? 'bg-amber-400 text-black' : win.amount === 0 ? 'bg-slate-600 text-white' : 'bg-black/75 text-red-300'
                }`}
              >
                {win.amount > 0 ? `Thắng ${signedGold(win.amount)}` : win.amount === 0 ? 'Hoàn tiền' : `${signedGold(win.amount)}`}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {countdown !== null && phase === 'betting' && (
        <div className="absolute right-[2cqw] top-[3cqh] grid h-[max(40px,20cqh)] w-[max(40px,20cqh)] place-items-center rounded-full border-4 border-amber-400 bg-black/70 text-[max(16px,10cqh)] font-extrabold text-amber-300">
          {countdown}
        </div>
      )}
    </div>
  );
}
