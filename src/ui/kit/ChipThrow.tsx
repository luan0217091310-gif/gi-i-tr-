import { motion } from 'framer-motion';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { playSfx } from '../../audio/sound';
import { Chip } from '../../baccarat/ui/Chip';
import { STANDARD_CHIPS } from '../../shared/vip';
import { shortGold } from '../format';
import { usePrefersReducedMotion } from './preferences';

/** Thời gian phỉnh bay từ khay tới ô cược (ms). Chồng phỉnh trong ô chờ đúng chừng này mới hiện lá trên cùng. */
export const CHIP_FLIGHT_MS = 540;

interface Flight {
  id: number;
  value: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  size: number;
}

function FlyingChip({ f, onDone }: { f: Flight; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof el.animate !== 'function') {
      onDone();
      return;
    }
    const dx = f.x0 - f.x1;
    const dy = f.y0 - f.y1;
    const lift = Math.min(170, 70 + Math.hypot(dx, dy) * 0.22);
    const spin = dx > 0 ? -1 : 1;
    // Ném theo đường vòng cung: bay lên, xoay, rơi xuống ô, nảy nhẹ rồi nằm yên.
    const anim = el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(0.8) rotate(0deg)`, offset: 0 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - lift}px) scale(1.28) rotate(${spin * 200}deg)`, offset: 0.5 },
        { transform: `translate(0px, -10px) scale(1.06) rotate(${spin * 345}deg)`, offset: 0.86 },
        { transform: `translate(0px, 0px) scale(1) rotate(${spin * 360}deg)`, offset: 1 },
      ],
      { duration: CHIP_FLIGHT_MS, easing: 'cubic-bezier(0.3, 0.05, 0.3, 1)' },
    );
    anim.onfinish = () => {
      playSfx('chip');
      onDone();
    };
    return () => anim.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={ref}
      className="pointer-events-none fixed z-[70]"
      style={{ left: f.x1 - f.size / 2, top: f.y1 - f.size / 2, width: f.size, height: f.size, filter: 'drop-shadow(0 12px 10px rgba(0,0,0,0.5))' }}
      aria-hidden="true"
    >
      <Chip value={f.value} />
    </div>
  );
}

let seq = 0;

/**
 * Ném phỉnh: phỉnh đang chọn ở khay bay vào giữa ô cược. `throwChip(từ, tới, mệnh giá)`;
 * gắn `layer` vào cây React để vẽ các phỉnh đang bay. Giảm chuyển động → chỉ phát tiếng phỉnh.
 */
export function useChipThrow() {
  const [flights, setFlights] = useState<Flight[]>([]);
  const reduce = usePrefersReducedMotion();
  const throwChip = useCallback(
    (from: HTMLElement | null | undefined, to: HTMLElement | null | undefined, value: number) => {
      if (reduce || !from || !to) {
        playSfx('chip');
        return;
      }
      const a = from.getBoundingClientRect();
      const b = to.getBoundingClientRect();
      const wide = to.dataset.wide === '1';
      const size = wide ? Math.round(Math.min(60, Math.max(40, b.height * 0.5))) : Math.round(Math.min(38, Math.max(28, Math.min(b.width, b.height) * 0.56)));
      setFlights((f) => [
        ...f.slice(-10),
        { id: ++seq, value, x0: a.left + a.width / 2, y0: a.top + a.height / 2, x1: b.left + b.width * (wide ? 0.8 : 0.5), y1: b.top + b.height / 2, size },
      ]);
    },
    [reduce],
  );
  const layer =
    typeof document === 'undefined'
      ? null
      : createPortal(
          <>
            {flights.map((f) => (
              <FlyingChip key={f.id} f={f} onDone={() => setFlights((x) => x.filter((y) => y.id !== f.id))} />
            ))}
          </>,
          document.body,
        );
  return { throwChip, layer, delayMs: reduce ? 0 : CHIP_FLIGHT_MS };
}

/* Ô lớn (Tài, Xỉu, Con, Cái, Hòa) gắn data-wide="1": chồng phỉnh lệch phải để chữ cửa vẫn đọc được; ô nhỏ đặt giữa. */

/** Tách số vàng thành các phỉnh mệnh giá lớn trước (tối đa 6 lá để chồng không quá cao). */
function decompose(amount: number): number[] {
  const out: number[] = [];
  let left = amount;
  for (const c of [...STANDARD_CHIPS].sort((a, b) => b - a)) {
    while (left >= c && out.length < 6) {
      out.push(c);
      left -= c;
    }
  }
  if (!out.length) out.push(STANDARD_CHIPS[0]);
  return out;
}

/**
 * Chồng phỉnh nằm trong ô cược: các lá xếp chồng lệch nhau như thật, lá trên cùng rơi xuống khi phỉnh
 * bay tới nơi; dưới chồng là số vàng đã đặt. Kích thước theo ô (đo bằng phần tử cha).
 */
export function ChipStack({ amount, wide, delayMs = 0 }: { amount: number; wide?: boolean; delayMs?: number }) {
  const chips = decompose(amount);
  const size = wide ? 'clamp(40px, 4.6vw, 60px)' : 'clamp(28px, 3vw, 38px)';
  const step = wide ? 5 : 3.5;
  return (
    <span
      className={`pointer-events-none absolute top-1/2 z-[3] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${wide ? 'left-[80%]' : 'left-1/2'}`}
      aria-hidden="true"
    >
      <span className="relative block" style={{ width: size, height: `calc(${size} + ${(chips.length - 1) * step}px)` }}>
        {chips.map((v, i) => (
          <motion.span
            key={`${i}-${v}`}
            initial={{ y: -34, scale: 1.25, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            transition={{ delay: delayMs / 1000, type: 'spring', stiffness: 560, damping: 20 }}
            className="absolute left-0 block"
            style={{ bottom: i * step, width: size, height: size, zIndex: i, filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.45))' }}
          >
            <Chip value={v} label={shortGold(v)} />
          </motion.span>
        ))}
      </span>
      <motion.span
        key={amount}
        initial={{ scale: 1.3, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: delayMs / 1000 }}
        className={`mt-1 rounded-full bg-black/75 px-2 font-bold tabular text-[#fde7a6] ${wide ? 'text-[14px]' : 'text-[12px]'}`}
      >
        {shortGold(amount)}
      </motion.span>
    </span>
  );
}
