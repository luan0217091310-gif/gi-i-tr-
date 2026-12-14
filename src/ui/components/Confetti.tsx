import { motion } from 'framer-motion';
import { useMemo } from 'react';
import { useSettings } from '../../store/settingsStore';

const COLORS = ['#f5c542', '#34d399', '#60a5fa', '#f87171', '#c084fc', '#fbbf24'];

/** Pháo giấy nhẹ khi thắng lớn / về Nhất (tôn trọng giảm hiệu ứng). */
export function Confetti({ count = 28 }: { count?: number }) {
  const reduced = useSettings((s) => s.reducedMotion);
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        x: 10 + ((i * 37) % 80),
        dx: ((i % 9) - 4) * 14,
        rot: ((i * 73) % 360) + 180,
        delay: (i % 7) * 0.05,
        dur: 1.1 + (i % 5) * 0.18,
        color: COLORS[i % COLORS.length],
        w: 6 + (i % 4) * 2,
      })),
    [count],
  );

  if (reduced) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <motion.div
          key={p.id}
          initial={{ left: `${p.x}%`, top: '-4%', rotate: 0, opacity: 1 }}
          animate={{ left: `calc(${p.x}% + ${p.dx}px)`, top: '105%', rotate: p.rot, opacity: 0 }}
          transition={{ duration: p.dur, delay: p.delay, ease: 'easeIn' }}
          style={{ width: p.w, height: p.w * 0.6, background: p.color }}
          className="absolute rounded-[1px]"
        />
      ))}
    </div>
  );
}
