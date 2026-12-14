import { AnimatePresence, motion } from 'framer-motion';
import { comboName } from '../../engine/combos';
import type { Trick } from '../../engine/types';
import type { SeatPos } from '../../store/gameStore';
import { CardFace } from './Card';

const FROM: Record<SeatPos, { x: string; y: string }> = {
  bottom: { x: '0cqw', y: '30cqh' },
  left: { x: '-35cqw', y: '0cqh' },
  top: { x: '0cqw', y: '-30cqh' },
  right: { x: '35cqw', y: '0cqh' },
};

interface Props {
  trick: Trick;
  names: string[];
  positions: SeatPos[];
  fourColor: boolean;
  reducedMotion: boolean;
}

/** Giữa bàn: bộ vừa đánh + tên người đánh; các bộ trước mờ dần bên dưới. */
export function PlayArea({ trick, names, positions, fourColor, reducedMotion }: Props) {
  const plays = trick.plays;
  const last = plays.length ? plays[plays.length - 1] : null;
  const prev = plays.slice(Math.max(0, plays.length - 3), -1);
  const cardW = 7.2;
  return (
    <div className="pointer-events-none relative flex h-full w-full flex-col items-center justify-center">
      <div className="absolute inset-0 flex items-center justify-center">
        {prev.map((p, i) => {
          const depth = prev.length - i;
          const n = p.combo.cards.length;
          const step = Math.min(cardW * 0.55, 30 / Math.max(1, n));
          return (
            <div
              key={`${p.player}-${p.combo.cards.join('.')}`}
              className="absolute flex"
              style={{ opacity: 0.45 - depth * 0.12, transform: `translateY(${-depth * 3}cqh) scale(${1 - depth * 0.1})` }}
            >
              {p.combo.cards.map((c, j) => (
                <div key={c} style={{ width: `${cardW}cqw`, height: `${cardW * 1.4}cqw`, marginLeft: j ? `${step - cardW}cqw` : 0 }}>
                  <CardFace card={c} fourColor={fourColor} />
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <AnimatePresence mode="popLayout">
        {last && (
          <motion.div
            key={`${last.player}-${last.combo.cards.join('.')}`}
            className="relative z-10 flex flex-col items-center"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: FROM[positions[last.player]].x, y: FROM[positions[last.player]].y, scale: 0.7 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
          >
            <div className="flex">
              {last.combo.cards.map((c, j) => {
                const n = last.combo.cards.length;
                const step = Math.min(cardW * 0.62, 40 / Math.max(1, n));
                return (
                  <motion.div
                    key={c}
                    layoutId={last.player === 0 ? `card-${c}` : undefined}
                    className="shadow-[0_6px_14px_rgba(0,0,0,0.5)]"
                    style={{ width: `${cardW}cqw`, height: `${cardW * 1.4}cqw`, marginLeft: j ? `${step - cardW}cqw` : 0, borderRadius: '0.8cqw' }}
                  >
                    <CardFace card={c} fourColor={fourColor} />
                  </motion.div>
                );
              })}
            </div>
            <div className="mt-[0.8cqh] rounded-full bg-black/55 px-[1.2cqw] py-[0.3cqh] text-[2.1cqh] font-semibold text-shadow">
              {names[last.player]} · {comboName(last.combo)}
              {last.chop && <span className="ml-[0.5cqw] font-extrabold text-red-400">CHẶT</span>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!last && (
        <div className="rounded-full bg-black/30 px-[1.5cqw] py-[0.5cqh] text-[2.2cqh] text-emerald-100/80">
          {names[trick.leader]} dẫn vòng
        </div>
      )}
    </div>
  );
}
