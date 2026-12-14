import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { toCoins } from '../../engine/scoring';
import type { GameResult } from '../../engine/types';
import type { SeatInfo } from '../../store/gameStore';
import { formatGold, signedGold } from '../format';
import { Avatar } from './Avatar';

const PLACE = ['Nhất', 'Nhì', 'Ba', 'Bét'];

function placeName(i: number, n: number, cong: boolean): string {
  if (cong) return 'Cóng';
  if (i === n - 1) return 'Bét';
  return PLACE[i] ?? `${i + 1}`;
}

/** Số chạy từ 0 → giá trị. */
export function CountUp({ value, duration = 900, className }: { value: number; duration?: number; className?: string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      setV(Math.round(value * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span className={className}>{signedGold(v)}</span>;
}

interface Props {
  result: GameResult;
  seats: SeatInfo[];
  bet: number;
  onNext: () => void;
  onLeave: () => void;
  onReplaySame?: () => void;
  onReview?: () => void;
}

export function ResultModal({ result, seats, bet, onNext, onLeave, onReplaySame, onReview }: Props) {
  const n = seats.length;
  const name = (p: number) => (seats[p].isHuman ? 'Bạn' : seats[p].name);
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55">
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="panel max-h-[92cqh] w-[62cqw] overflow-y-auto rounded-[2cqh] p-[2.2cqh] scroll-thin"
      >
        <h2 className="mb-[1.5cqh] text-center text-[4.2cqh] font-extrabold text-amber-300 text-shadow">
          {result.instantWin ? `TỚI TRẮNG — ${result.instantWin.label}` : 'Kết quả ván'}
        </h2>
        <div className="space-y-[1cqh]">
          {result.ranking.map((p, i) => {
            const delta = toCoins(result.totals[p], bet);
            const cong = result.cong.includes(p);
            return (
              <div key={p} className={`flex items-center gap-[1.2cqw] rounded-xl px-[1.2cqw] py-[0.8cqh] ${seats[p].isHuman ? 'bg-amber-400/15 ring-1 ring-amber-300/60' : 'bg-white/5'}`}>
                <div className="w-[8cqw] text-[2.8cqh] font-extrabold text-amber-200">{placeName(i, n, cong)}</div>
                <div className="h-[7cqh] w-[7cqh] overflow-hidden rounded-full">
                  <Avatar variant={seats[p].avatar} human={seats[p].isHuman} />
                </div>
                <div className="flex-1 text-[2.6cqh] font-semibold">{name(p)}</div>
                <div className="text-[1.9cqh] text-slate-300">còn {result.cardsLeft[p]} lá</div>
                <CountUp value={delta} className={`w-[16cqw] text-right text-[3cqh] font-extrabold ${delta >= 0 ? 'text-emerald-300' : 'text-red-300'}`} />
              </div>
            );
          })}
        </div>
        {result.events.length > 0 && (
          <div className="mt-[1.6cqh] rounded-xl bg-black/30 p-[1.2cqh] text-[2cqh]">
            <div className="mb-[0.6cqh] font-bold text-amber-200">Các khoản trong ván</div>
            {result.events.map((e, i) => (
              <div key={i} className="flex justify-between gap-[1cqw] text-slate-200">
                <span>
                  {name(e.from)} → {name(e.to)}: {e.note}
                </span>
                <span className="font-semibold">{formatGold(toCoins(e.amount, bet))}</span>
              </div>
            ))}
          </div>
        )}
        <div className="mt-[2cqh] flex flex-wrap justify-center gap-[1.2cqw]">
          <button type="button" className="btn-primary min-h-[44px] rounded-xl px-[2.4cqw] text-[2.8cqh] font-extrabold" onClick={onNext}>
            Ván mới
          </button>
          {onReview && (
            <button type="button" className="btn-secondary min-h-[44px] rounded-xl px-[2cqw] text-[2.6cqh] font-bold" onClick={onReview}>
              Xem lại
            </button>
          )}
          {onReplaySame && (
            <button type="button" className="btn-secondary min-h-[44px] rounded-xl px-[2cqw] text-[2.6cqh] font-bold" onClick={onReplaySame}>
              Chơi lại ván này
            </button>
          )}
          <button type="button" className="btn-secondary min-h-[44px] rounded-xl px-[2cqw] text-[2.6cqh] font-bold" onClick={onLeave}>
            Rời bàn
          </button>
        </div>
      </motion.div>
    </div>
  );
}
