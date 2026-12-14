import { useRef, useState } from 'react';
import { CardBack, CardFace } from '../../ui/components/Card';
import type { BCard } from '../engine/cards';
import { toFaceId } from './BacCard';

/**
 * Nặn bài: kéo lớp lưng bài sang bất kỳ hướng nào (hoặc chạm) để mở dần lá bài bên dưới.
 */
export function SqueezeCard({
  card,
  sideways,
  fourColor,
  onReveal,
}: {
  card: BCard;
  sideways?: boolean;
  fourColor?: boolean;
  onReveal: () => void;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ sx: number; sy: number; active: boolean; moved: number } | null>(null);
  const revealed = useRef(false);

  const finish = () => {
    if (revealed.current) return;
    revealed.current = true;
    onReveal();
  };

  return (
    <div
      className="relative aspect-[5/7] h-full touch-none select-none"
      style={{ transform: sideways ? 'rotate(90deg)' : undefined }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { sx: e.clientX, sy: e.clientY, active: true, moved: 0 };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d?.active || revealed.current) return;
        const dx = e.clientX - d.sx;
        const dy = e.clientY - d.sy;
        d.moved = Math.hypot(dx, dy);
        setOffset({ x: dx, y: dy });
        if (d.moved >= 36) finish();
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        if (d.moved < 8) {
          finish();
          return;
        }
        setOffset({ x: 0, y: 0 });
      }}
      onPointerCancel={() => {
        drag.current = null;
        setOffset({ x: 0, y: 0 });
      }}
      role="button"
      tabIndex={0}
      aria-label="Kéo hoặc chạm để nặn lá bài"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') finish();
      }}
    >
      {/* Mặt bài thật bên dưới */}
      <div className="absolute inset-0 overflow-hidden rounded-lg shadow-lg">
        <CardFace card={toFaceId(card)} fourColor={fourColor} />
      </div>
      {/* Lưng bài trượt theo tay */}
      <div
        className="absolute inset-0 cursor-grab rounded-lg shadow-xl ring-2 ring-amber-300 transition-transform duration-75 active:cursor-grabbing"
        style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      >
        <CardBack />
        <span className="pointer-events-none absolute inset-x-1 bottom-1 rounded bg-black/75 px-1 py-0.5 text-center text-[8px] font-bold text-amber-200">
          Nặn / Chạm
        </span>
      </div>
    </div>
  );
}
