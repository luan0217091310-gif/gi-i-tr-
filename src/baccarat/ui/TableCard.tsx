import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { playSfx } from '../../audio/sound';
import { CardBack, CardFace } from '../../ui/components/Card';
import { usePrefersReducedMotion } from '../../ui/kit/preferences';
import type { BCard } from '../engine/cards';
import { toFaceId } from './BacCard';

/**
 * Bay từ hộp bài (shoe) tới ô: đo vị trí thật của shoe và ô rồi chạy Web Animations
 * (chỉ transform + opacity). Giảm chuyển động → hiện ngay tại chỗ.
 */
function useDealFrom(el: RefObject<HTMLElement | null>, shoe: RefObject<HTMLElement | null> | undefined, delayMs: number, reduce: boolean) {
  useLayoutEffect(() => {
    const node = el.current;
    const from = shoe?.current;
    if (!node || !from || reduce || typeof node.animate !== 'function') return;
    const a = node.getBoundingClientRect();
    const b = from.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    // Bay theo đường cong: lá nhấc lên khỏi mặt bàn giữa đường, xoay dần, trượt quá một chút rồi nằm yên.
    const anim = node.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) rotate(-32deg) scale(0.6)`, opacity: 0, offset: 0 },
        { opacity: 1, offset: 0.1 },
        { transform: `translate(${dx * 0.42}px, ${dy * 0.42 - 34}px) rotate(-14deg) scale(0.95)`, offset: 0.48, easing: 'ease-out' },
        { transform: `translate(${-dx * 0.03}px, 3px) rotate(3deg) scale(1.03)`, offset: 0.84, easing: 'ease-in-out' },
        { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1, offset: 1 },
      ],
      { duration: 720, delay: delayMs, easing: 'cubic-bezier(0.25, 0.8, 0.35, 1)', fill: 'backwards' },
    );
    const t = setTimeout(() => playSfx('slide'), delayMs);
    return () => {
      anim.cancel();
      clearTimeout(t);
    };
    // chỉ chạy một lần khi lá được chia ra
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** Khung cho lá thứ ba đặt ngang (theo lệ chia Baccarat). */
function Slot({ sideways, tilt = 0, children, className = '' }: { sideways?: boolean; tilt?: number; children: React.ReactNode; className?: string }) {
  // Lá nằm hơi lệch một chút như được đặt bằng tay, không thẳng tắp như máy.
  const style = tilt ? { rotate: `${tilt}deg` } : undefined;
  if (!sideways)
    return (
      <div className={`relative aspect-[5/7] h-full ${className}`} style={style}>
        {children}
      </div>
    );
  return (
    <div className={`relative aspect-[7/5] h-[72%] self-end ${className}`} style={style}>
      <div className="absolute left-1/2 top-1/2 aspect-[5/7] h-[140%] -translate-x-1/2 -translate-y-1/2 rotate-90">{children}</div>
    </div>
  );
}

/** Lá bài úp được chia tới, lật 3D khi `open`. */
export function FlipCard({
  card,
  open,
  sideways,
  fourColor,
  shoe,
  dealDelay = 0,
  highlight,
  peek,
  tilt,
}: {
  card: BCard;
  open: boolean;
  sideways?: boolean;
  fourColor?: boolean;
  shoe?: RefObject<HTMLElement | null>;
  dealDelay?: number;
  highlight?: boolean;
  /** Nhấc nhẹ mép lá ngay trước khi lật. */
  peek?: boolean;
  tilt?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = usePrefersReducedMotion();
  useDealFrom(ref, shoe, dealDelay, reduce);
  return (
    <Slot sideways={sideways} tilt={tilt}>
      <div ref={ref} className="la-bai absolute inset-0">
        <div className={`la-bai-trong ${open ? 'la-bai-mo' : peek ? 'la-bai-he' : ''}`}>
          <div className={`mat-bai mat-truoc ${highlight ? 'la-bai-sang' : ''}`}>
            <CardFace card={toFaceId(card)} fourColor={fourColor} />
          </div>
          <div className="mat-bai mat-sau">
            <CardBack />
          </div>
        </div>
      </div>
    </Slot>
  );
}

/**
 * Nặn bài: kéo lưng bài theo hướng bất kỳ để hé dần mặt bài bên dưới.
 * Lưng bài trượt theo tay; chỉ lật hẳn khi đã kéo ra ~90% lá. Thả giữa chừng thì lưng bài nằm yên để nặn tiếp.
 * Enter/Space để mở ngay.
 */
export function PeelCard({
  card,
  sideways,
  fourColor,
  shoe,
  dealDelay = 0,
  label,
  onOpen,
  tilt,
}: {
  card: BCard;
  sideways?: boolean;
  fourColor?: boolean;
  shoe?: RefObject<HTMLElement | null>;
  dealDelay?: number;
  label: string;
  onOpen: () => void;
  tilt?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = usePrefersReducedMotion();
  useDealFrom(ref, shoe, dealDelay, reduce);
  const [off, setOff] = useState({ x: 0, y: 0, dragging: false });
  const drag = useRef<{ sx: number; sy: number; w: number; h: number; moved: boolean } | null>(null);
  const done = useRef(false);
  const size = useRef({ w: 80, h: 112 });
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );

  const finish = () => {
    if (done.current) return;
    done.current = true;
    playSfx('flip');
    onOpen();
  };

  // Lá ngang (lá thứ ba) nằm trong khung xoay 90°: đổi hướng kéo trên màn hình về hệ toạ độ của lá.
  const toLocal = (x: number, y: number) => (sideways ? { x: y, y: -x } : { x, y });
  // Mức hé: lưng bài đã trượt được bao nhiêu phần của lá (theo chiều kéo nhiều hơn).
  const progress = Math.min(1, Math.max(Math.abs(off.x) / size.current.w, Math.abs(off.y) / size.current.h));
  const dist = Math.hypot(off.x, off.y);

  return (
    <Slot sideways={sideways} tilt={tilt}>
      <div
        ref={ref}
        role="button"
        tabIndex={0}
        aria-label={`${label}. Kéo lưng bài ra gần hết lá để mở, hoặc nhấn Enter`}
        className="nan-bai absolute inset-0 cursor-grab touch-none select-none rounded-[8%] outline-offset-4 active:cursor-grabbing"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            finish();
          }
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const el = e.currentTarget;
          size.current = { w: el.offsetWidth || 80, h: el.offsetHeight || 112 };
          // tiếp tục từ chỗ đang hé dở, không bắt nặn lại từ đầu
          const cur = sideways ? { x: -off.y, y: off.x } : { x: off.x, y: off.y };
          drag.current = { sx: e.clientX - cur.x, sy: e.clientY - cur.y, w: size.current.w, h: size.current.h, moved: false };
          setOff((o) => ({ ...o, dragging: true }));
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || done.current) return;
          const { x, y } = toLocal(e.clientX - d.sx, e.clientY - d.sy);
          if (Math.hypot(x, y) > 4) d.moved = true;
          setOff({ x, y, dragging: true });
          // chỉ mở hẳn khi lưng bài đã kéo ra gần hết lá (thấy đủ số và chất)
          if (Math.max(Math.abs(x) / d.w, Math.abs(y) / d.h) >= 0.9) finish();
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (done.current) return;
          // chạm nhẹ không kéo: hé một góc để gợi ý cách nặn
          if (d && !d.moved && dist < 6) {
            setOff({ x: 14, y: -18, dragging: false });
            if (hintTimer.current) clearTimeout(hintTimer.current);
            hintTimer.current = setTimeout(() => !done.current && setOff({ x: 0, y: 0, dragging: false }), 420);
            return;
          }
          // thả tay giữa chừng: lưng bài nằm yên ở đó để nặn tiếp
          setOff((o) => ({ ...o, dragging: false }));
        }}
        onPointerCancel={() => {
          drag.current = null;
          setOff((o) => ({ ...o, dragging: false }));
        }}
      >
        <div className="absolute inset-0">
          <CardFace card={toFaceId(card)} fourColor={fourColor} />
        </div>
        {/* Bóng lưng bài đổ xuống mặt bài vừa hé: nằm dưới lưng bài, đi theo tay và lệch dần về phía kéo.
            Bóng vẽ sẵn một lần; khi kéo chỉ đổi transform + opacity nên mượt 60fps. */}
        <div
          className="pointer-events-none absolute inset-0 rounded-[8%] shadow-[0_0_14px_5px_rgba(0,0,0,0.55)]"
          aria-hidden="true"
          style={{
            translate: `${off.x + (dist ? (off.x / dist) * (3 + progress * 7) : 0)}px ${off.y + (dist ? (off.y / dist) * (3 + progress * 7) : 0)}px`,
            rotate: `${Math.max(-8, Math.min(8, off.x / 12))}deg`,
            opacity: dist ? 0.35 + progress * 0.55 : 0,
            transition: off.dragging ? 'none' : 'translate 380ms var(--ease-lo-xo), rotate 380ms var(--ease-lo-xo), opacity 380ms ease',
          }}
        />
        {/* lưng bài trượt theo tay */}
        <div
          className="absolute inset-0"
          style={{
            translate: `${off.x}px ${off.y}px`,
            rotate: `${Math.max(-8, Math.min(8, off.x / 12))}deg`,
            transition: off.dragging ? 'none' : 'translate 380ms var(--ease-lo-xo), rotate 380ms var(--ease-lo-xo)',
          }}
        >
          <CardBack />
        </div>
        {progress > 0.05 && (
          <span className="pointer-events-none absolute -bottom-2 left-1/2 h-1 w-3/4 -translate-x-1/2 overflow-hidden rounded-full bg-black/40" aria-hidden="true">
            <span className="block h-full rounded-full bg-vang" style={{ width: `${Math.min(100, (progress / 0.9) * 100)}%` }} />
          </span>
        )}
        {!off.dragging && dist === 0 && <span className="nan-goi-y pointer-events-none absolute -right-1 -top-1 h-3 w-3 rounded-full bg-vang" aria-hidden="true" />}
      </div>
    </Slot>
  );
}
