import { motion } from 'framer-motion';
import { memo } from 'react';
import { CardBack, CardFace } from '../../ui/components/Card';
import { type BCard, bRank, bSuit } from '../engine/cards';

/** Đổi mã lá Baccarat (A=0…K=12) sang mã lá dùng chung của bộ vẽ (3=0…2=12). */
export function toFaceId(c: BCard): number {
  const r = bRank(c);
  const tl = r === 0 ? 11 : r === 1 ? 12 : r - 2;
  return tl * 4 + bSuit(c);
}

/** Lá bài có hoạt hình lật; lá thứ ba nằm ngang. */
export const BacCard = memo(function BacCard({
  card,
  sideways,
  faceUp = true,
  instant,
  fourColor,
  highlight,
  dim,
}: {
  card: BCard;
  sideways?: boolean;
  faceUp?: boolean;
  instant?: boolean;
  fourColor?: boolean;
  highlight?: boolean;
  dim?: boolean;
}) {
  return (
    <motion.div
      className="relative aspect-[5/7] h-full"
      style={{ perspective: 600 }}
      initial={instant ? false : { opacity: 0, y: -60, scale: 0.7 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: sideways ? 90 : 0 }}
      transition={{ duration: instant ? 0 : 0.35, ease: 'easeOut' }}
    >
      <motion.div
        className="absolute inset-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]"
        initial={instant ? false : { rotateY: 180 }}
        animate={{ rotateY: faceUp ? 0 : 180 }}
        transition={{ duration: instant ? 0 : 0.4, delay: instant ? 0 : 0.18 }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
          <CardFace card={toFaceId(card)} fourColor={fourColor} highlight={highlight} dim={dim} />
        </div>
        <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
          <CardBack />
        </div>
      </motion.div>
    </motion.div>
  );
});
