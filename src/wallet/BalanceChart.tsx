import { useMemo, useRef, useState } from 'react';
import { formatGold, shortGold } from '../ui/format';
import { downsample, formatDateTime } from './walletHistory';
import type { BalancePoint } from './walletLogic';

/**
 * Biểu đồ số dư (một chuỗi → không cần chú giải). Đường 2px, vùng tô ~10%,
 * lưới mảnh, nhãn giá trị ở điểm cuối, rê chuột/chạm để xem từng điểm.
 * Mọi màu lấy từ token giao diện nên tự đổi theo Sơn mài (tối) và Men ngọc (sáng):
 * đường dùng --color-vang, nền --color-then, chữ --color-trung / --color-tro, lưới --color-line rất nhạt.
 */
const LINE = 'var(--color-vang)';
const SURFACE = 'var(--color-then)';
const INK = 'var(--color-trung)';
const MUTED = 'var(--color-tro)';
const W = 640;
const H = 220;
const PAD = { l: 54, r: 70, t: 14, b: 26 };

function niceTicks(max: number): number[] {
  if (max <= 0) return [0];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  // Mốc cuối phải >= giá trị lớn nhất, nếu không đường số dư sẽ vượt khỏi khung
  const ticks: number[] = [0];
  while (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

export function BalanceChart({ series }: { series: BalancePoint[] }) {
  const pts = useMemo(() => downsample(series), [series]);
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  if (pts.length < 2) {
    return <div className="rounded-xl bg-then p-4 text-[14px] text-tro">Chưa đủ dữ liệu để vẽ biểu đồ. Chơi vài phiên rồi quay lại nhé.</div>;
  }
  const maxV = Math.max(...pts.map((p) => p.balance)) * 1.08;
  const ticks = niceTicks(maxV);
  const yMax = ticks[ticks.length - 1] || 1;
  const x = (i: number) => PAD.l + (i / (pts.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v / yMax) * (H - PAD.t - PAD.b);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join(' ');
  const area = `${line} L${x(pts.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const last = pts[pts.length - 1];

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = ref.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (pts.length - 1));
    setHover(Math.max(0, Math.min(pts.length - 1, i)));
  };

  const hp = hover !== null ? pts[hover] : null;
  return (
    <div className="relative w-full">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-none"
        style={{ background: SURFACE, borderRadius: 12 }}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={`Biểu đồ số dư vàng, hiện tại ${formatGold(last.balance)} vàng`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeOpacity="0.1" strokeWidth="1" />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={MUTED} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {shortGold(t)}
            </text>
          </g>
        ))}
        <path d={area} fill={LINE} opacity="0.12" />
        <path d={line} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(pts.length - 1)} cy={y(last.balance)} r="4.5" fill={LINE} stroke={SURFACE} strokeWidth="2" />
        <text x={x(pts.length - 1) + 8} y={y(last.balance) + 4} fontSize="12" fontWeight="600" fill={INK}>
          {shortGold(last.balance)}
        </text>
        <text x={PAD.l} y={H - 8} fontSize="11" fill={MUTED}>
          {formatDateTime(pts[0].t)}
        </text>
        <text x={W - PAD.r} y={H - 8} fontSize="11" fill={MUTED} textAnchor="end">
          {formatDateTime(last.t)}
        </text>
        {hp && hover !== null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke={INK} strokeOpacity="0.4" strokeWidth="1" />
            <circle cx={x(hover)} cy={y(hp.balance)} r="5" fill={LINE} stroke={SURFACE} strokeWidth="2" />
          </g>
        )}
      </svg>
      {hp && hover !== null && (
        <div
          className="pointer-events-none absolute top-2 rounded-lg bg-then-2 px-3 py-1.5 text-[13px] text-trung shadow-lg ring-1 ring-line/10"
          style={{ left: `${Math.min(70, Math.max(2, (x(hover) / W) * 100 - 10))}%` }}
        >
          <div className="text-tro">{formatDateTime(hp.t)}</div>
          <div className="flex items-center gap-1.5 font-semibold">
            <span className="inline-block h-0.5 w-3" style={{ background: LINE }} />
            {formatGold(hp.balance)} vàng
          </div>
        </div>
      )}
    </div>
  );
}
