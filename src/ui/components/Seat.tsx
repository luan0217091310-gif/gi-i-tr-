import { AnimatePresence, motion } from 'framer-motion';
import { memo, useEffect, useState } from 'react';
import type { Card } from '../../engine/cards';
import type { SeatInfo, SeatPos } from '../../store/gameStore';
import { shortGold } from '../format';
import { Avatar } from './Avatar';
import { CardBack, CardFace } from './Card';

interface SeatProps {
  seat: SeatInfo;
  pos: SeatPos;
  cardCount: number;
  isTurn: boolean;
  deadline: number | null;
  turnSeconds: number;
  passed: boolean;
  thinking: boolean;
  bubble?: { text: string; key: number };
  place: number | null;
  cong: boolean;
  revealed?: Card[] | null;
  fourColor: boolean;
  onAvatarClick?: () => void;
}

/** Giây còn lại tới hạn chót, cập nhật 5 lần mỗi giây. */
export function useSecondsLeft(deadline: number | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [deadline]);
  return deadline ? Math.max(0, (deadline - now) / 1000) : 0;
}

/** Vòng đếm giờ quanh avatar (ngọc → vàng → son) kèm số giây còn lại. */
function TimerRing({ deadline, total }: { deadline: number; total: number }) {
  const sec = useSecondsLeft(deadline);
  const frac = Math.min(1, sec / total);
  const color = frac > 0.5 ? '#7cc7a8' : frac > 0.25 ? '#e9bf63' : '#e2553a';
  const C = 2 * Math.PI * 46;
  return (
    <>
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-[-10%] h-[120%] w-[120%] -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth="7" />
        <circle cx="50" cy="50" r="46" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${C * frac} ${C}`} />
      </svg>
      <span
        className={`absolute -bottom-[1.2cqh] -right-[1.2cqh] grid h-[4.6cqh] min-h-[22px] min-w-[22px] place-items-center rounded-full px-[0.6cqh] font-display text-[2.5cqh] font-bold tabular text-white shadow ${sec <= 5 ? 'dong-ho-gap' : ''}`}
        style={{ background: color === '#e9bf63' ? '#9a6a1c' : color === '#e2553a' ? '#b23a22' : '#2e7d63' }}
        aria-hidden="true"
      >
        {Math.ceil(sec)}
      </span>
    </>
  );
}

export const Seat = memo(function Seat(p: SeatProps) {
  const vertical = p.pos === 'left' || p.pos === 'right';
  const bao = p.cardCount === 1 && p.place === null && !p.cong;
  const placeLabel = p.place !== null ? ['Nhất', 'Nhì', 'Ba', 'Bét'][p.place] ?? '' : p.cong ? 'Cóng' : null;
  return (
    <div className={`flex items-center gap-[1cqw] ${p.pos === 'right' ? 'flex-row-reverse' : ''}`}>
      <div className="relative flex flex-col items-center">
        <button
          type="button"
          onClick={p.onAvatarClick}
          className={`relative h-[11cqh] w-[11cqh] min-h-[40px] min-w-[40px] rounded-full ${p.isTurn ? 'luot-sang' : 'ring-[0.3cqh] ring-black/40'} ${p.place !== null || p.cong ? 'opacity-60' : ''}`}
          aria-label={p.seat.name}
        >
          <div className="h-full w-full overflow-hidden rounded-full shadow-lg">
            <Avatar variant={p.seat.avatar} human={p.seat.isHuman} />
          </div>
          {p.isTurn && p.deadline && <TimerRing deadline={p.deadline} total={p.turnSeconds > 0 ? p.turnSeconds : 20} />}
          {p.thinking && (
            <span className="absolute -bottom-[1cqh] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-[0.8cqw] text-[1.7cqh]">
              đang nghĩ…
            </span>
          )}
        </button>
        <div className="mt-[0.6cqh] max-w-[16cqw] rounded-md bg-black/55 px-[0.8cqw] py-[0.2cqh] text-center leading-tight">
          <div className="truncate text-[2.1cqh] font-semibold text-shadow">{p.seat.name}</div>
          <div className="text-[1.9cqh] font-bold text-amber-300">{shortGold(p.seat.gold)}</div>
        </div>
        {placeLabel && (
          <div className="absolute -top-[2cqh] rounded-full bg-gradient-to-b from-amber-300 to-amber-600 px-[0.8cqw] text-[1.9cqh] font-extrabold text-amber-950 shadow">
            {placeLabel}
          </div>
        )}
        <AnimatePresence>
          {p.bubble && (
            <motion.div
              key={p.bubble.key}
              initial={{ opacity: 0, y: 6, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-none absolute z-30 whitespace-nowrap rounded-xl border border-amber-300/60 bg-slate-950/92 px-[1cqw] py-[0.45cqh] text-[2cqh] font-bold text-amber-100 shadow-lg ${
                p.pos === 'top' ? 'right-full top-[1.2cqh] mr-[1.2cqw]' : '-top-[4.6cqh]'
              }`}
            >
              {p.bubble.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {!p.seat.isHuman && (
        <div className={`relative ${vertical ? '' : ''}`}>
          {p.revealed && p.revealed.length ? (
            <div className="flex" style={{ maxWidth: '22cqw' }}>
              {p.revealed.map((c, i) => (
                <div key={c} className="h-[7.4cqh] w-[5.3cqh] shrink-0" style={{ marginLeft: i ? '-2.9cqh' : 0 }}>
                  <CardFace card={c} fourColor={p.fourColor} />
                </div>
              ))}
            </div>
          ) : p.cardCount > 0 ? (
            <div className="relative h-[9cqh] w-[6.4cqh]">
              <div className="absolute inset-0 translate-x-[0.5cqh] translate-y-[0.3cqh] rotate-6">
                <CardBack />
              </div>
              <div className="absolute inset-0">
                <CardBack />
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="rounded-full bg-black/70 px-[0.7cqw] text-[2.6cqh] font-extrabold text-white">{p.cardCount}</span>
              </div>
            </div>
          ) : null}
          {bao && (
            <div className="blink absolute -right-[1.5cqw] -top-[1.5cqh] rounded bg-red-600 px-[0.5cqw] text-[1.8cqh] font-extrabold text-white shadow">
              BÁO
            </div>
          )}
          {p.passed && !p.isTurn && (
            <div className="absolute -bottom-[2.2cqh] left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-950/85 px-[0.6cqw] text-[1.6cqh] font-semibold text-slate-200 ring-1 ring-white/15">
              đã bỏ
            </div>
          )}
        </div>
      )}
    </div>
  );
});
