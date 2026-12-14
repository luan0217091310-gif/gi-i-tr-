import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { LivePhase } from '../../../server/liveTables';
import { playSfx } from '../../audio/sound';
import { useSettings } from '../../store/settingsStore';
import type { TaiXiuRoll } from '../engine/taixiu';
import { Dice3D } from './Dice3D';

/**
 * Đĩa & Bát úp xúc xắc 3D trực quan:
 * - betting (15s): bát đóng kín, đếm ngược nhận cược.
 * - action (3s): hiệu ứng lắc mạnh + âm thanh xóc xúc xắc.
 * - reveal (20s): người chơi kéo nắp bát (chuột hoặc cảm ứng) để nặn từng viên,
 *   hoặc bấm "Mở ngay"; hết 20s nắp bát tự động nhấc mở ra.
 */
export function DiceBowl({
  phase,
  secLeft,
  roundId,
  roll,
  onRevealed,
}: {
  phase: LivePhase;
  secLeft: number;
  roundId: string;
  roll: TaiXiuRoll | null;
  onRevealed?: () => void;
}) {
  const reduced = useSettings((s) => s.reducedMotion);
  const [opened, setOpened] = useState(false);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const notifiedRef = useRef<string>('');

  // Reset trạng thái nắp bát mỗi khi sang phiên mới
  useEffect(() => {
    setOpened(false);
    setDrag({ x: 0, y: 0 });
    dragStart.current = null;
  }, [roundId]);

  // Âm thanh lắc xúc xắc khi vào pha action (3s)
  useEffect(() => {
    if (phase === 'action') {
      playSfx('deal');
      const id = setTimeout(() => playSfx('deal'), 450);
      return () => clearTimeout(id);
    }
  }, [phase, roundId]);

  // Hết thời gian mở bát (<= 1s cuối) -> tự động mở
  useEffect(() => {
    if (phase === 'reveal' && secLeft <= 1 && !opened) {
      setOpened(true);
      setDrag({ x: 0, y: 0 });
    }
  }, [phase, secLeft, opened]);

  useEffect(() => {
    if (opened && phase === 'reveal' && roll && notifiedRef.current !== roundId) {
      notifiedRef.current = roundId;
      playSfx('play');
      onRevealed?.();
    }
  }, [opened, phase, roll, roundId, onRevealed]);

  const canPeel = phase === 'reveal' && !!roll && !opened;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canPeel) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = { x: e.clientX - drag.x, y: e.clientY - drag.y };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canPeel || !dragStart.current) return;
    const nx = e.clientX - dragStart.current.x;
    const ny = e.clientY - dragStart.current.y;
    setDrag({ x: nx, y: ny });
    if (Math.hypot(nx, ny) >= 95) {
      setOpened(true);
      setDrag({ x: 0, y: 0 });
      dragStart.current = null;
    }
  };

  const onPointerUp = () => {
    if (!canPeel || !dragStart.current) return;
    dragStart.current = null;
    if (Math.hypot(drag.x, drag.y) < 95) {
      setDrag({ x: 0, y: 0 });
    }
  };

  const outcomeBadge =
    opened && roll
      ? roll.outcome === 'triple'
        ? { text: `BÃO ${roll.dice[0]}-${roll.dice[1]}-${roll.dice[2]} (${roll.total})`, cls: 'bg-amber-400 text-amber-950' }
        : roll.outcome === 'tai'
          ? { text: `TÀI · ${roll.total} điểm`, cls: 'bg-red-600 text-white' }
          : { text: `XỈU · ${roll.total} điểm`, cls: 'bg-blue-600 text-white' }
      : null;

  return (
    <div className="relative flex flex-col items-center justify-center py-2">
      {/* Đĩa nhung đựng 3 viên xúc xắc */}
      <div className="relative grid h-48 w-48 place-items-center rounded-full border-4 border-amber-400/70 bg-[radial-gradient(circle,#14532d_0%,#052e16_75%,#021a0d_100%)] shadow-[0_12px_36px_rgba(0,0,0,0.75)] sm:h-56 sm:w-56">
        {/* 3 viên xúc xắc chỉ hiển thị khi server đã công bố (phase !== 'betting') */}
        {roll && phase !== 'betting' && (
          <div className="relative flex flex-wrap items-center justify-center gap-2 px-4">
            <Dice3D value={roll.dice[0]} size={52} tilt={-8} />
            <Dice3D value={roll.dice[1]} size={52} tilt={7} />
            <Dice3D value={roll.dice[2]} size={52} tilt={-4} />
          </div>
        )}

        {/* Nắp bát úp (đóng khi betting/action, kéo mở được khi reveal, ẩn hẳn khi opened) */}
        {!opened && (
          <motion.div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            animate={
              phase === 'action' && !reduced
                ? { x: [0, -14, 14, -12, 12, -8, 8, 0], y: [0, -8, 6, -6, 4, 0], rotate: [0, -9, 9, -7, 7, 0] }
                : { x: drag.x, y: drag.y, rotate: drag.x * 0.06 }
            }
            transition={
              phase === 'action' && !reduced
                ? { duration: 0.55, repeat: Infinity }
                : { type: 'spring', stiffness: 280, damping: 24 }
            }
            className={`absolute inset-2 flex flex-col items-center justify-center rounded-full border-4 border-amber-300/80 bg-[radial-gradient(circle_at_35%_30%,#1e6b4f_0%,#0b3b28_65%,#061d14_100%)] shadow-[inset_0_8px_18px_rgba(255,255,255,0.2),0_12px_28px_rgba(0,0,0,0.8)] ${
              canPeel ? 'cursor-grab active:cursor-grabbing touch-none' : ''
            }`}
            aria-label={canPeel ? 'Kéo bát ra để mở xúc xắc' : 'Bát xúc xắc đang úp'}
          >
            <div className="h-7 w-7 rounded-full border-2 border-amber-300 bg-gradient-to-b from-amber-200 to-amber-600 shadow-lg" />
            <div className="mt-2 text-center">
              {phase === 'betting' && (
                <>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200">Đang nhận cược</div>
                  <div className="text-3xl font-black text-amber-300">{secLeft}s</div>
                </>
              )}
              {phase === 'action' && (
                <>
                  <div className="text-sm font-extrabold text-amber-300">Đang lắc bát…</div>
                  <div className="text-xs text-emerald-100/80">{secLeft}s</div>
                </>
              )}
              {phase === 'reveal' && (
                <>
                  <div className="text-xs font-extrabold text-amber-200">Kéo bát để nặn!</div>
                  <div className="text-lg font-black text-white">Tự mở sau {secLeft}s</div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Nút mở ngay hoặc kết quả sau khi mở */}
      <div className="mt-2.5 flex min-h-[36px] items-center justify-center gap-2">
        {canPeel && (
          <button
            type="button"
            onClick={() => {
              setOpened(true);
              setDrag({ x: 0, y: 0 });
            }}
            className="btn-primary min-h-[38px] rounded-full px-4 text-xs font-extrabold"
          >
            Mở bát ngay ({secLeft}s)
          </button>
        )}
        {outcomeBadge && (
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={`rounded-full px-4 py-1 text-sm font-extrabold shadow-lg ${outcomeBadge.cls}`}
          >
            {outcomeBadge.text} · Ván tiếp theo sau {secLeft}s
          </motion.div>
        )}
      </div>
    </div>
  );
}
