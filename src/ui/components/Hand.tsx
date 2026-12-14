import { motion } from 'framer-motion';
import { useCallback, useMemo, useRef } from 'react';
import { analyzeHand } from '../../ai/handAnalyzer';
import { type Card, sortCards } from '../../engine/cards';
import { CardFace } from './Card';

interface HandProps {
  cards: Card[];
  selected: Card[];
  sortMode: 'rank' | 'combo';
  fourColor: boolean;
  disabled?: boolean;
  /** Lá được gợi ý (viền sáng). */
  hinted?: Card[];
  onToggle: (c: Card) => void;
  onSet: (cards: Card[]) => void;
  onDoubleTap: (c: Card) => void;
}

/** Thứ tự hiển thị: theo số, hoặc theo bộ (cách xếp tối ưu). */
export function orderHand(cards: Card[], mode: 'rank' | 'combo'): Card[] {
  if (mode === 'rank') return sortCards(cards);
  const a = analyzeHand(cards);
  const groups = [...a.groups].sort((x, y) => x.combo.cards[0] - y.combo.cards[0]);
  return groups.flatMap((g) => g.combo.cards);
}

const CARD_W = 8.6; // cqw
const AREA_W = 74; // cqw

/**
 * Bài của bạn xoè chồng dưới đáy.
 * Chạm để chọn (lá nhô lên), vuốt ngang để chọn nhiều lá, chạm đúp → tự chọn bộ hợp lý.
 */
export function Hand({ cards, selected, sortMode, fourColor, disabled, hinted, onToggle, onSet, onDoubleTap }: HandProps) {
  const ordered = useMemo(() => orderHand(cards, sortMode), [cards, sortMode]);
  const n = ordered.length;
  const step = n > 1 ? Math.min(CARD_W * 0.72, (AREA_W - CARD_W) / (n - 1)) : 0;
  const total = n ? CARD_W + step * (n - 1) : 0;
  const drag = useRef<{ mode: 'add' | 'remove'; visited: Set<Card>; startCard: Card; moved: boolean } | null>(null);
  const lastTap = useRef<{ card: Card; t: number } | null>(null);
  const selSet = useMemo(() => new Set(selected), [selected]);
  const hintSet = useMemo(() => new Set(hinted ?? []), [hinted]);

  const cardAt = (x: number, y: number): Card | null => {
    const el = document.elementFromPoint(x, y)?.closest('[data-card]');
    if (!el) return null;
    const v = Number((el as HTMLElement).dataset.card);
    return Number.isFinite(v) ? v : null;
  };

  const onPointerDown = useCallback(
    (e: React.PointerEvent, c: Card) => {
      if (disabled) return;
      e.preventDefault();
      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
      const now = Date.now();
      if (lastTap.current && lastTap.current.card === c && now - lastTap.current.t < 320) {
        lastTap.current = null;
        drag.current = null;
        onDoubleTap(c);
        return;
      }
      lastTap.current = { card: c, t: now };
      drag.current = { mode: selSet.has(c) ? 'remove' : 'add', visited: new Set([c]), startCard: c, moved: false };
      onToggle(c);
    },
    [disabled, onDoubleTap, onToggle, selSet],
  );

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const c = cardAt(e.clientX, e.clientY);
    if (c === null || d.visited.has(c)) return;
    d.visited.add(c);
    d.moved = true;
    const next = new Set(selSet);
    for (const v of d.visited) {
      if (d.mode === 'add') next.add(v);
      else next.delete(v);
    }
    onSet([...next]);
  };

  const end = () => {
    drag.current = null;
  };

  return (
    <div
      className="relative h-full touch-none"
      style={{ width: `${total}cqw` }}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerLeave={end}
      onPointerCancel={end}
    >
      {ordered.map((c, i) => {
        const sel = selSet.has(c);
        return (
          <motion.div
            key={c}
            layoutId={`card-${c}`}
            data-card={c}
            className="absolute bottom-0 cursor-pointer"
            style={{ left: `${i * step}cqw`, width: `${CARD_W}cqw`, height: `${CARD_W * 1.4}cqw`, zIndex: i }}
            animate={{ y: sel ? '-18%' : '0%' }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            onPointerDown={(e) => onPointerDown(e, c)}
          >
            <div
              className={`h-full w-full rounded-[0.9cqw] ${sel ? 'shadow-[0_0_0_0.35cqw_#f5c542,0_6px_14px_rgba(0,0,0,0.5)]' : 'shadow-[0_3px_8px_rgba(0,0,0,0.45)]'} ${hintSet.has(c) && !sel ? 'ring-[0.4cqw] ring-sky-400' : ''}`}
            >
              <CardFace card={c} fourColor={fourColor} />
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
