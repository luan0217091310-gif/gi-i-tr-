import { useEffect, useRef } from 'react';
import {
  type BeadCell,
  type BigRoadCell,
  type DerivedCell,
  type DerivedColor,
  buildAllRoads,
} from '../roads/roads';
import type { RoadEntry } from '../tableLogic';

const ROWS = 6;
/** Màu nét trên nền sơn mài tối (đã kiểm mù màu và tương phản bằng trình kiểm bảng màu). */
const COLOR_HEX: Record<DerivedColor, string> = { R: '#e2553a', B: '#6d8fd8' };
const WIN_HEX: Record<'B' | 'P' | 'T', string> = { B: '#e2553a', P: '#6d8fd8', T: '#4fae8a' };
/** Màu nền hạt có chữ trắng (đủ 4,5:1). */
const BEAD_FILL: Record<'B' | 'P' | 'T', string> = { B: '#b23a22', P: '#3d63b8', T: '#2e7d63' };
const WIN_TEXT: Record<'B' | 'P' | 'T', string> = { B: 'Cái', P: 'Con', T: 'Hòa' };

/** Một ký hiệu đơn của cầu phụ (dùng trong ô lưới và nút Hỏi Cái / Hỏi Con). */
export function DerivedSymbol({
  kind,
  color,
  size = 14,
  blink,
}: {
  kind: 'bigEye' | 'small' | 'cockroach';
  color: DerivedColor | null;
  size?: number;
  blink?: boolean;
}) {
  if (!color) {
    return (
      <span className="inline-grid place-items-center text-[10px] font-bold text-tro" style={{ width: size, height: size }}>
        ·
      </span>
    );
  }
  const stroke = COLOR_HEX[color];
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" className={blink ? 'blink' : undefined} aria-hidden>
      {kind === 'bigEye' && <circle cx="10" cy="10" r="6.5" fill="none" stroke={stroke} strokeWidth="3.2" />}
      {kind === 'small' && <circle cx="10" cy="10" r="7" fill={stroke} />}
      {kind === 'cockroach' && <line x1="4" y1="16" x2="16" y2="4" stroke={stroke} strokeWidth="3.4" strokeLinecap="round" />}
    </svg>
  );
}

function GridWrap({ cols, cellPx, children }: { cols: number; cellPx: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollLeft = ref.current.scrollWidth;
  }, [cols]);

  return (
    <div ref={ref} className="overflow-x-auto rounded-lg bg-[#1c1411] scroll-thin">
      <div
        className="relative"
        style={{
          minWidth: '100%',
          width: cols * cellPx,
          height: ROWS * cellPx,
          backgroundImage:
            'linear-gradient(to right, rgba(242,233,218,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(242,233,218,0.07) 1px, transparent 1px)',
          backgroundSize: `${cellPx}px ${cellPx}px`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** 1. Bảng hạt (Châu Bàn Tử). */
export function BeadPlateGrid({ cells, minCols = 10, cellPx = 18 }: { cells: BeadCell[]; minCols?: number; cellPx?: number }) {
  const maxCol = cells.length ? cells[cells.length - 1].col + 1 : 0;
  const cols = Math.max(minCols, maxCol + 1);
  return (
    <GridWrap cols={cols} cellPx={cellPx}>
      {cells.map((c) => (
        <div
          key={c.index}
          className="absolute grid place-items-center"
          style={{ left: c.col * cellPx, top: c.row * cellPx, width: cellPx, height: cellPx }}
          title={`Ván ${c.index + 1}: ${WIN_TEXT[c.entry.winner]} thắng, Con ${c.entry.playerTotal}, Cái ${c.entry.bankerTotal}`}
        >
          <svg viewBox="0 0 24 24" className="h-[86%] w-[86%]">
            <circle
              cx="12"
              cy="12"
              r="10.2"
              fill={BEAD_FILL[c.entry.winner]}
              stroke={c.entry.natural ? '#d8a648' : 'none'}
              strokeWidth={c.entry.natural ? 2 : 0}
            />
            <text x="12" y="12.5" dy="0.32em" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">
              {c.entry.winner === 'B' ? c.entry.bankerTotal : c.entry.playerTotal}
            </text>
            {c.entry.bankerPair && <circle cx="4" cy="4" r="3" fill={WIN_HEX.B} stroke="#1c1411" strokeWidth="1.2" />}
            {c.entry.playerPair && <circle cx="20" cy="20" r="3" fill={WIN_HEX.P} stroke="#1c1411" strokeWidth="1.2" />}
          </svg>
        </div>
      ))}
    </GridWrap>
  );
}

/** 2. Đại lộ (Big Road). */
export function BigRoadGrid({
  cells,
  colsUsed,
  preview,
  minCols = 14,
  cellPx = 16,
}: {
  cells: BigRoadCell[];
  colsUsed: number;
  preview?: BigRoadCell | null;
  minCols?: number;
  cellPx?: number;
}) {
  const cols = Math.max(minCols, colsUsed + 2);
  const renderCell = (c: BigRoadCell, isPreview = false) => (
    <div
      key={isPreview ? 'preview' : c.index}
      className={`absolute grid place-items-center ${isPreview ? 'blink' : ''}`}
      style={{ left: c.col * cellPx, top: c.row * cellPx, width: cellPx, height: cellPx }}
    >
      <svg viewBox="0 0 24 24" className="h-[88%] w-[88%]">
        <circle cx="12" cy="12" r="9" fill="none" stroke={WIN_HEX[c.winner]} strokeWidth="3.2" opacity={isPreview ? 0.85 : 1} />
        {c.ties > 0 && (
          <>
            <line x1="5" y1="19" x2="19" y2="5" stroke={WIN_HEX.T} strokeWidth="2.8" strokeLinecap="round" />
            {c.ties > 1 && (
              <text x="12" y="12.5" dy="0.33em" textAnchor="middle" fontSize="10" fontWeight="900" fill="#f2e9da">
                {c.ties}
              </text>
            )}
          </>
        )}
        {c.bankerPair && <circle cx="4.5" cy="4.5" r="3" fill={WIN_HEX.B} stroke="#1c1411" strokeWidth="1" />}
        {c.playerPair && <circle cx="19.5" cy="19.5" r="3" fill={WIN_HEX.P} stroke="#1c1411" strokeWidth="1" />}
      </svg>
    </div>
  );

  return (
    <GridWrap cols={cols} cellPx={cellPx}>
      {cells.map((c) => renderCell(c, false))}
      {preview && renderCell(preview, true)}
    </GridWrap>
  );
}

/** 3–5. Lưới 3 bảng cầu phụ (Đại nhãn tử, Tiểu lộ, Gián lộ). */
export function DerivedRoadGrid({
  kind,
  cells,
  colsUsed,
  preview,
  minCols = 10,
  cellPx = 13,
}: {
  kind: 'bigEye' | 'small' | 'cockroach';
  cells: DerivedCell[];
  colsUsed: number;
  preview?: DerivedCell | null;
  minCols?: number;
  cellPx?: number;
}) {
  const cols = Math.max(minCols, colsUsed + 2);
  return (
    <GridWrap cols={cols} cellPx={cellPx}>
      {cells.map((c, idx) => (
        <div
          key={idx}
          className="absolute grid place-items-center"
          style={{ left: c.col * cellPx, top: c.row * cellPx, width: cellPx, height: cellPx }}
        >
          <DerivedSymbol kind={kind} color={c.color} size={Math.round(cellPx * 0.85)} />
        </div>
      ))}
      {preview && (
        <div
          className="absolute grid place-items-center"
          style={{ left: preview.col * cellPx, top: preview.row * cellPx, width: cellPx, height: cellPx }}
        >
          <DerivedSymbol kind={kind} color={preview.color} size={Math.round(cellPx * 0.85)} blink />
        </div>
      )}
    </GridWrap>
  );
}

/** Tính trước toàn bộ lưới (kể cả ô nhấp nháy khi bật Hỏi Cái / Hỏi Con). */
export function computeDisplayRoads(results: readonly RoadEntry[], ask: 'B' | 'P' | null) {
  const base = buildAllRoads(results);
  if (!ask) return { base, bigPreview: null, eyePreview: null, smallPreview: null, cockPreview: null };

  const hyp = buildAllRoads([
    ...results,
    { winner: ask, playerTotal: 0, bankerTotal: 0, playerPair: false, bankerPair: false, natural: false },
  ]);
  const bigPreview = hyp.big.cells.length > base.big.cells.length ? hyp.big.cells[hyp.big.cells.length - 1] : null;
  const eyePreview = hyp.bigEye.cells.length > base.bigEye.cells.length ? hyp.bigEye.cells[hyp.bigEye.cells.length - 1] : null;
  const smallPreview = hyp.small.cells.length > base.small.cells.length ? hyp.small.cells[hyp.small.cells.length - 1] : null;
  const cockPreview = hyp.cockroach.cells.length > base.cockroach.cells.length ? hyp.cockroach.cells[hyp.cockroach.cells.length - 1] : null;

  return { base, bigPreview, eyePreview, smallPreview, cockPreview };
}
