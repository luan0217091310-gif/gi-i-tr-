import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LivePhase } from '../../../server/liveTables';
import { playSfx } from '../../audio/sound';
import { usePrefersReducedMotion } from '../../ui/kit/preferences';
import type { TaiXiuRoll } from '../engine/taixiu';
import { Dice3D } from './Dice3D';

/** Vị trí 3 viên trên đĩa (theo %), xoay khác nhau mỗi phiên cho tự nhiên. */
function layout(roundId: string): { x: number; y: number; r: number }[] {
  let h = 0;
  for (let i = 0; i < roundId.length; i++) h = (h * 31 + roundId.charCodeAt(i)) >>> 0;
  const j = (k: number) => (((h >> (k * 5)) & 31) / 31 - 0.5) * 2; // -1..1
  return [
    { x: 36 + j(0) * 4, y: 38 + j(1) * 4, r: j(2) * 24 },
    { x: 63 + j(3) * 4, y: 41 + j(4) * 4, r: j(5) * 24 },
    { x: 49 + j(1) * 4, y: 64 + j(2) * 3, r: j(0) * 24 },
  ];
}

/**
 * Bát xúc xắc:
 * - Đặt cửa: bát úp kín, hiện đồng hồ; 3 giây cuối bát run nhẹ, nghe xúc xắc lạch cạch.
 * - Chốt (3 giây): lắc mạnh.
 * - Mở: tự nhấc nắp, hoặc người chơi kéo nắp ra (chế độ tự nặn bát). Xúc xắc tung lên rồi nảy về chỗ.
 */
export function DiceBowl({
  phase,
  secLeft,
  roundId,
  roll,
  manual,
  onOpened,
}: {
  phase: LivePhase;
  secLeft: number;
  roundId: string;
  roll: TaiXiuRoll | null;
  manual: boolean;
  onOpened: () => void;
}) {
  const reduce = usePrefersReducedMotion();
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [faces, setFaces] = useState<[number, number, number] | null>(null);
  const [settled, setSettled] = useState(false);
  const start = useRef<{ x: number; y: number; size: number } | null>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const notified = useRef('');

  useEffect(() => {
    setOpen(false);
    setDrag({ x: 0, y: 0, active: false });
    setFaces(null);
    setSettled(false);
  }, [roundId]);

  // Lắc bát khi vừa chốt: tiếng lạch cạch lặp lại suốt pha lắc
  useEffect(() => {
    if (phase !== 'action') return;
    playSfx('rattle');
    const id = setInterval(() => playSfx('rattle'), 700);
    return () => clearInterval(id);
  }, [phase, roundId]);

  // Dữ liệu bàn được lấy lại mỗi giây (đối tượng roll mới mỗi lần): hẹn giờ chỉ phụ thuộc "đã có kết quả",
  // không phụ thuộc đối tượng, để mỗi lần lấy dữ liệu không huỷ hẹn giờ đang chạy.
  const rollRef = useRef(roll);
  rollRef.current = roll;
  const openedCb = useRef(onOpened);
  openedCb.current = onOpened;
  const hasRoll = !!roll;

  // Bát tự mở: khoảng 1 giây sau khi vào pha mở
  useEffect(() => {
    if (phase !== 'reveal' || !hasRoll || open || manual) return;
    const t = setTimeout(() => setOpen(true), 1000);
    return () => clearTimeout(t);
  }, [phase, hasRoll, open, manual, roundId]);

  // Tự nặn mà chưa mở: 2 giây cuối thì nhấc giúp
  useEffect(() => {
    if (manual && phase === 'reveal' && hasRoll && !open && secLeft <= 2) setOpen(true);
  }, [manual, phase, hasRoll, open, secLeft]);

  // Mở nắp: tiếng nhấc bát, xúc xắc tung đổi mặt vài lần rồi dừng ở kết quả
  useEffect(() => {
    const r = rollRef.current;
    if (!open || !r || notified.current === roundId) return;
    notified.current = roundId;
    playSfx('slide');
    // Tự nặn: người chơi đã thấy xúc xắc dưới nắp, không tung lại nữa.
    if (reduce || manual) {
      setFaces(r.dice);
      setSettled(true);
      openedCb.current();
      return;
    }
    let n = 0;
    let done = false;
    const id = setInterval(() => {
      n++;
      if (n >= 7) {
        clearInterval(id);
        done = true;
        setFaces(r.dice);
        setSettled(true);
        playSfx('flip');
        openedCb.current();
        return;
      }
      setFaces([1 + ((n * 2 + 1) % 6), 1 + ((n * 5 + 3) % 6), 1 + ((n * 3 + 2) % 6)] as [number, number, number]);
    }, 70);
    return () => {
      clearInterval(id);
      if (!done) notified.current = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, roundId, hasRoll]);

  // Cỡ xúc xắc theo bề ngang bát thật (bát co giãn theo màn 360px tới máy tính).
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(236);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setBoxW(el.offsetWidth || 236);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dieSize = Math.round(Math.max(34, Math.min(64, boxW * 0.25)));

  const canPeel = manual && phase === 'reveal' && !!roll && !open;
  const pos = layout(roundId);
  const trembling = phase === 'betting' && secLeft <= 3 && secLeft > 0;
  const lidClass = open ? 'bat-mo' : phase === 'action' ? 'bat-lac' : trembling ? 'bat-run' : '';
  const dist = Math.hypot(drag.x, drag.y);

  // Nắp nghiêng 3°–6° theo hướng kéo (mép phía tay kéo nhấc lên) và bóng nắp tách dần khỏi đĩa.
  const lift = Math.min(1, dist / (boxW * 0.86));
  const tiltDeg = dist > 4 ? 3 + lift * 3 : 0;
  const axis = dist > 4 ? `${(-drag.y / dist).toFixed(3)} ${(drag.x / dist).toFixed(3)} 0` : '0 0 1';

  return (
    <div ref={boxRef} className="relative mx-auto aspect-square w-[clamp(164px,48vw,236px)] select-none [perspective:760px] lg:w-[clamp(220px,20vw,268px)]">
      {/* Đĩa */}
      <div ref={plateRef} className="dia absolute inset-[4%] rounded-full">
        {(faces ?? (canPeel && roll ? roll.dice : null))?.map((f, i) => (
            <div
              key={i}
              className={`absolute -translate-x-1/2 -translate-y-1/2 ${faces && !settled ? 'xx-tung' : ''}`}
              style={{ left: `${pos[i].x}%`, top: `${pos[i].y}%`, animationDelay: `${i * 70}ms` }}
            >
              <Dice3D value={f} size={dieSize} tilt={pos[i].r} />
            </div>
          ))}
      </div>

      {/* Bóng nắp bát trên đĩa: vẽ sẵn, khi nhấc nắp chỉ dịch + mờ dần (compositor). */}
      {!open && (
        <div
          className="bat-bong pointer-events-none absolute inset-[3%] rounded-full"
          aria-hidden="true"
          style={{
            translate: `${drag.x * 0.55}px ${drag.y * 0.55 + 6 + lift * 10}px`,
            scale: `${1 + lift * 0.12}`,
            opacity: 0.6 - lift * 0.3,
            transition: drag.active ? 'none' : 'translate 360ms var(--ease-lo-xo), scale 360ms var(--ease-lo-xo), opacity 360ms ease',
          }}
        />
      )}

      {/* Nắp bát */}
      <div
        role={canPeel ? 'button' : undefined}
        tabIndex={canPeel ? 0 : -1}
        aria-label={canPeel ? 'Kéo nắp bát ra để mở, hoặc nhấn Enter' : undefined}
        className={`bat absolute inset-[1%] rounded-full ${lidClass} ${canPeel ? 'cursor-grab touch-none active:cursor-grabbing' : ''}`}
        style={
          open
            ? { ['--bx' as string]: `${drag.x * 3 || 140}px`, ['--by' as string]: `${drag.y * 3 || -220}px` }
            : {
                translate: `${drag.x}px ${drag.y}px`,
                rotate: `${axis} ${tiltDeg}deg`,
                transition: drag.active ? 'none' : 'translate 360ms var(--ease-lo-xo), rotate 360ms var(--ease-lo-xo)',
              }
        }
        onKeyDown={(e) => {
          if (canPeel && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        onPointerDown={(e) => {
          if (!canPeel) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { x: e.clientX - drag.x, y: e.clientY - drag.y, size: e.currentTarget.getBoundingClientRect().width };
          setDrag((d) => ({ ...d, active: true }));
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!canPeel || !s) return;
          const x = e.clientX - s.x;
          const y = e.clientY - s.y;
          setDrag({ x, y, active: true });
          // chỉ mở hẳn khi nắp đã kéo gần ra khỏi đĩa (thấy đủ 3 viên)
          if (Math.hypot(x, y) >= s.size * 0.86) {
            start.current = null;
            setOpen(true);
          }
        }}
        onPointerUp={() => {
          start.current = null;
          // thả tay giữa chừng: nắp nằm yên ở đó để kéo tiếp
          if (!open) setDrag((d) => ({ ...d, active: false }));
        }}
      >
        <div className="bat-num absolute left-1/2 top-1/2 h-[16%] w-[16%] -translate-x-1/2 -translate-y-1/2 rounded-full" />
        {phase === 'betting' && (
          <div className="absolute inset-x-0 top-[60%] text-center">
            <div className={`font-display text-[clamp(34px,10vw,46px)] font-bold leading-none tabular ${trembling ? 'text-[#ffd9cf]' : 'text-[#f6f1e4]'}`}>{secLeft}</div>
            <div className="mt-1 text-[12px] font-medium text-[#e8efe9]/85 sm:text-[13px]">giây đặt cửa</div>
          </div>
        )}
        {phase === 'action' && <div className="absolute inset-x-0 top-[62%] text-center text-[15px] font-semibold text-[#f6f1e4]">Đang lắc…</div>}
        {canPeel && dist < 4 && (
          <div className="absolute inset-x-0 top-[60%] text-center text-[14px] font-semibold text-[#f6f1e4]">
            Kéo nắp bát
            <br />
            để mở
          </div>
        )}
      </div>
    </div>
  );
}
