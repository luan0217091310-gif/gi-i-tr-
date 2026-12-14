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

/** Độ nghiêng tự nhiên (-4°..+4°) theo bộ bài để bài đặt xuống bàn trông thật tay. */
function playAngle(cards: number[]): number {
  const seed = cards.reduce((a, c) => (a * 31 + c) | 0, 7);
  return ((Math.abs(seed) % 9) - 4) * 0.9;
}

/** Giữa bàn: bộ vừa đánh (nghiêng tự nhiên) + tên người đánh; các bộ trước mờ lùi bên dưới. */
export function PlayArea({ trick, names, positions, fourColor, reducedMotion }: Props) {
  const plays = trick.plays;
  const last = plays.length ? plays[plays.length - 1] : null;
  const prev = plays.slice(Math.max(0, plays.length - 3), -1);
  const cardW = 7.4;

  return (
    <div className="pointer-events-none relative flex h-full w-full flex-col items-center justify-center">
      <div className="absolute inset-0 flex items-center justify-center">
        {prev.map((p, i) => {
          const depth = prev.length - i;
          const n = p.combo.cards.length;
          const step = Math.min(cardW * 0.54, 30 / Math.max(1, n));
          const rot = reducedMotion ? 0 : playAngle(p.combo.cards) * 1.1;
          return (
            <div
              key={`${p.player}-${p.combo.cards.join('.')}`}
              className="absolute flex"
              style={{
                opacity: 0.36 - depth * 0.1,
                transform: `translateY(${-depth * 2.8}cqh) scale(${1 - depth * 0.1}) rotate(${rot}deg)`,
              }}
            >
              {p.combo.cards.map((c, j) => (
                <div key={c} style={{ width: `${cardW}cqw`, height: `${cardW * 1.4}cqw`, marginLeft: j ? `${step - cardW}cqw` : 0 }}>
                  <CardFace card={c} fourColor={fourColor} dim />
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
            initial={
              reducedMotion
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    x: FROM[positions[last.player]].x,
                    y: FROM[positions[last.player]].y,
                    scale: 0.72,
                    rotate: playAngle(last.combo.cards) * 2.2,
                  }
            }
            animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: reducedMotion ? 0 : playAngle(last.combo.cards) }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 270, damping: 25 }}
          >
            <div className="flex">
              {last.combo.cards.map((c, j) => {
                const n = last.combo.cards.length;
                const step = Math.min(cardW * 0.62, 42 / Math.max(1, n));
                const cardTilt = reducedMotion || n <= 1 ? 0 : ((j - (n - 1) / 2) / Math.max(1, n - 1)) * 4;
                return (
                  <motion.div
                    key={c}
                    layoutId={last.player === 0 ? `card-${c}` : undefined}
                    className="shadow-[0_8px_18px_rgba(0,0,0,0.58)]"
                    style={{
                      width: `${cardW}cqw`,
                      height: `${cardW * 1.4}cqw`,
                      marginLeft: j ? `${step - cardW}cqw` : 0,
                      borderRadius: '0.8cqw',
                      transform: `rotate(${cardTilt}deg)`,
                    }}
                  >
                    <CardFace card={c} fourColor={fourColor} />
                  </motion.div>
                );
              })}
            </div>
            <div className="mt-[1cqh] rounded-full border border-[#fde7a6]/25 bg-[#160f0c]/85 px-[1.3cqw] py-[0.35cqh] text-[2.1cqh] font-semibold text-trung shadow-md">
              {names[last.player]} · {comboName(last.combo)}
              {last.chop && <span className="ml-[0.6cqw] rounded-full bg-son px-[0.6cqw] py-[0.1cqh] font-display text-[1.9cqh] font-bold text-white">CHẶT</span>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!last && (
        <div className="rounded-full border border-line/15 bg-[#160f0c]/65 px-[1.6cqw] py-[0.55cqh] text-[2.2cqh] font-medium text-trung/90">
          {names[trick.leader]} dẫn vòng
        </div>
      )}
    </div>
  );
}
