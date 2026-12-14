import { useMemo, useRef, useState } from 'react';
import { formatGold, shortGold } from '../ui/format';
import { downsample, formatDateTime } from './walletHistory';
import type { BalancePoint } from './walletLogic';

/**
 * Biểu đồ số dư (một chuỗi → không cần chú giải). Đường 2px, vùng tô ~10%,
 * lưới mảnh, nhãn giá trị ở điểm cuối, rê chuột/chạm để xem từng điểm.
 * Màu đường #C99320 đã kiểm định (độ sáng + tương phản trên nền tối).
 */
const LINE = '#C99320';
const SURFACE = '#0a281c';
const W = 640;
const H = 220;
const PAD = { l: 54, r: 70, t: 14, b: 26 };

function niceTicks(max: number): number[] {
  if (max <= 0) return [0];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.01; v += step) ticks.push(v);
  return ticks;
}

export function BalanceChart({ series }: { series: BalancePoint[] }) {
  const pts = useMemo(() => downsample(series), [series]);
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  if (pts.length < 2) {
    return <div className="rounded-xl bg-black/25 p-4 text-sm text-slate-300">Chưa đủ dữ liệu để vẽ biểu đồ — chơi vài phiên nhé.</div>;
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
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="#ffffff1f" strokeWidth="1" />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#cbd5e1" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {shortGold(t)}
            </text>
          </g>
        ))}
        <path d={area} fill={LINE} opacity="0.1" />
        <path d={line} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(pts.length - 1)} cy={y(last.balance)} r="4.5" fill={LINE} stroke={SURFACE} strokeWidth="2" />
        <text x={x(pts.length - 1) + 8} y={y(last.balance) + 4} fontSize="12" fontWeight="600" fill="#f1f5f9">
          {shortGold(last.balance)}
        </text>
        <text x={PAD.l} y={H - 8} fontSize="11" fill="#94a3b8">
          {formatDateTime(pts[0].t)}
        </text>
        <text x={W - PAD.r} y={H - 8} fontSize="11" fill="#94a3b8" textAnchor="end">
          {formatDateTime(last.t)}
        </text>
        {hp && hover !== null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="#e2e8f0" strokeOpacity="0.5" strokeWidth="1" />
            <circle cx={x(hover)} cy={y(hp.balance)} r="5" fill={LINE} stroke={SURFACE} strokeWidth="2" />
          </g>
        )}
      </svg>
      {hp && hover !== null && (
        <div
          className="pointer-events-none absolute top-2 rounded-lg bg-slate-900/95 px-3 py-1.5 text-xs text-slate-100 shadow-lg ring-1 ring-white/10"
          style={{ left: `${Math.min(70, Math.max(2, (x(hover) / W) * 100 - 10))}%` }}
        >
          <div className="text-slate-400">{formatDateTime(hp.t)}</div>
          <div className="flex items-center gap-1.5 font-semibold">
            <span className="inline-block h-0.5 w-3" style={{ background: LINE }} />
            {formatGold(hp.balance)} vàng
          </div>
        </div>
      )}
    </div>
  );
}
