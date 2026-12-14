import { useMemo } from 'react';
import { Dialog } from '../../ui/components/Dialog';
import type { AskPrediction } from '../roads/roads';
import type { RoadEntry } from '../tableLogic';
import { BeadPlateGrid, BigRoadGrid, DerivedRoadGrid, DerivedSymbol, computeDisplayRoads } from './RoadGrids';

function AskButton({
  side,
  active,
  pred,
  onClick,
  compact,
}: {
  side: 'B' | 'P';
  active: boolean;
  pred: AskPrediction;
  onClick: () => void;
  compact?: boolean;
}) {
  const isB = side === 'B';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border px-3 text-[14px] font-semibold transition ${
        active
          ? 'border-vang bg-then-4 text-trung'
          : isB
            ? 'border-[#e2553a]/40 bg-[#561810]/40 text-[#ffd2c6] hover:bg-[#561810]/70'
            : 'border-[#6d8fd8]/40 bg-[#1a2c57]/40 text-[#d6e1ff] hover:bg-[#1a2c57]/70'
      }`}
      title={`Mô phỏng bảng cầu phụ nếu ván sau ra ${isB ? 'Cái' : 'Con'} (chỉ là mô phỏng bảng cầu, không dự đoán kết quả)`}
    >
      <span className="whitespace-nowrap">{isB ? 'Hỏi Cái' : 'Hỏi Con'}</span>
      <span className="flex shrink-0 items-center gap-1 rounded-md bg-[#1c1411] px-1.5 py-1">
        <DerivedSymbol kind="bigEye" color={pred.bigEye} size={compact ? 12 : 14} />
        <DerivedSymbol kind="small" color={pred.small} size={compact ? 12 : 14} />
        <DerivedSymbol kind="cockroach" color={pred.cockroach} size={compact ? 12 : 14} />
      </span>
    </button>
  );
}

/** 5 bảng cầu + Hỏi Cái / Hỏi Con hiển thị trong thanh bên bàn chơi. */
export function RoadsPanel({
  results,
  ask,
  onAsk,
  onExpand,
}: {
  results: readonly RoadEntry[];
  ask: 'B' | 'P' | null;
  onAsk: (a: 'B' | 'P' | null) => void;
  onExpand?: () => void;
}) {
  const { base, bigPreview, eyePreview, smallPreview, cockPreview } = useMemo(() => computeDisplayRoads(results, ask), [results, ask]);
  const toggleAsk = (s: 'B' | 'P') => onAsk(ask === s ? null : s);

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-3 gap-2">
        {(
          [
            ['Cái', base.stats.banker, '#e2553a'],
            ['Con', base.stats.player, '#6d8fd8'],
            ['Hòa', base.stats.tie, '#4fae8a'],
          ] as const
        ).map(([k, v, c]) => (
          <div key={k} className="rounded-xl bg-[#1c1411] px-3 py-2">
            <dt className="flex items-center gap-1.5 text-[13px] text-tro">
              <span className="h-2 w-2 rounded-full" style={{ background: c }} />
              {k}
            </dt>
            <dd className="font-display text-[22px] font-bold tabular text-trung">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center gap-2">
        <AskButton side="B" active={ask === 'B'} pred={base.askBanker} onClick={() => toggleAsk('B')} compact />
        <AskButton side="P" active={ask === 'P'} pred={base.askPlayer} onClick={() => toggleAsk('P')} compact />
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            className="btn-ghost grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[18px] text-tro hover:text-trung"
            title="Phóng to 5 bảng cầu"
            aria-label="Phóng to 5 bảng cầu"
          >
            ⤢
          </button>
        )}
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between text-[14px] font-semibold text-trung" title="Ghi chuỗi thắng liên tiếp theo cột; đổi bên sang cột mới">
          <span>Đại lộ</span>
          {base.big.leadingTies > 0 && <span className="text-[13px] font-normal text-tro">Hoà đầu cầu: {base.big.leadingTies}</span>}
        </div>
        <BigRoadGrid cells={base.big.cells} colsUsed={base.big.cols} preview={bigPreview} minCols={18} cellPx={18} />
      </div>

      <div>
        <div className="mb-1 text-[14px] font-semibold text-trung" title="Ghi tuần tự từng ván từ trên xuống dưới, mỗi cột 6 ván">
          Bảng hạt <span className="font-normal text-tro">(số là điểm bên thắng)</span>
        </div>
        <BeadPlateGrid cells={base.bead} minCols={14} cellPx={22} />
      </div>

      <div className="grid grid-cols-1 gap-1.5">
        <div>
          <div className="mb-0.5 text-[13px] font-semibold text-tro" title="So sánh độ đều của Đại lộ với cột cách 1 cột (k = 1)">
            Đại nhãn tử
          </div>
          <DerivedRoadGrid kind="bigEye" cells={base.bigEye.cells} colsUsed={base.bigEye.cols} preview={eyePreview} minCols={22} cellPx={14} />
        </div>
        <div>
          <div className="mb-0.5 text-[13px] font-semibold text-tro" title="So sánh độ đều của Đại lộ với cột cách 2 cột (k = 2)">
            Tiểu lộ
          </div>
          <DerivedRoadGrid kind="small" cells={base.small.cells} colsUsed={base.small.cols} preview={smallPreview} minCols={22} cellPx={14} />
        </div>
        <div>
          <div className="mb-0.5 text-[13px] font-semibold text-tro" title="So sánh độ đều của Đại lộ với cột cách 3 cột (k = 3)">
            Gián lộ
          </div>
          <DerivedRoadGrid kind="cockroach" cells={base.cockroach.cells} colsUsed={base.cockroach.cols} preview={cockPreview} minCols={22} cellPx={14} />
        </div>
      </div>
    </div>
  );
}

/** Cửa sổ phóng to xem đủ 5 bảng cầu cỡ lớn. */
export function RoadsFullModal({
  results,
  ask,
  onAsk,
  onClose,
}: {
  results: readonly RoadEntry[];
  ask: 'B' | 'P' | null;
  onAsk: (a: 'B' | 'P' | null) => void;
  onClose: () => void;
}) {
  const { base, bigPreview, eyePreview, smallPreview, cockPreview } = useMemo(() => computeDisplayRoads(results, ask), [results, ask]);
  const toggleAsk = (s: 'B' | 'P') => onAsk(ask === s ? null : s);

  return (
    <Dialog title="Bảng cầu Baccarat (5 bảng)" onClose={onClose} wide>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <AskButton side="B" active={ask === 'B'} pred={base.askBanker} onClick={() => toggleAsk('B')} />
          <AskButton side="P" active={ask === 'P'} pred={base.askPlayer} onClick={() => toggleAsk('P')} />
          <div className="flex gap-3 rounded-lg bg-[#1c1411] px-3 py-2 text-[14px] text-trung">
            <span>Cái {base.stats.banker}</span>
            <span>Con {base.stats.player}</span>
            <span>Hòa {base.stats.tie}</span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[auto_1fr]">
          <div>
            <div className="mb-1 text-[14px] font-semibold text-trung">1. Bảng hạt (Châu Bàn Tử)</div>
            <BeadPlateGrid cells={base.bead} minCols={8} cellPx={24} />
          </div>
          <div>
            <div className="mb-1 text-[14px] font-semibold text-trung">2. Đại lộ (Big Road)</div>
            <BigRoadGrid cells={base.big.cells} colsUsed={base.big.cols} preview={bigPreview} minCols={16} cellPx={24} />
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <div>
            <div className="mb-1 text-[14px] font-semibold text-trung">3. Đại nhãn tử</div>
            <DerivedRoadGrid kind="bigEye" cells={base.bigEye.cells} colsUsed={base.bigEye.cols} preview={eyePreview} minCols={12} cellPx={16} />
          </div>
          <div>
            <div className="mb-1 text-[14px] font-semibold text-trung">4. Tiểu lộ</div>
            <DerivedRoadGrid kind="small" cells={base.small.cells} colsUsed={base.small.cols} preview={smallPreview} minCols={12} cellPx={16} />
          </div>
          <div>
            <div className="mb-1 text-[14px] font-semibold text-trung">5. Gián lộ</div>
            <DerivedRoadGrid kind="cockroach" cells={base.cockroach.cells} colsUsed={base.cockroach.cols} preview={cockPreview} minCols={12} cellPx={16} />
          </div>
        </div>

        <p className="text-[13px] leading-relaxed text-tro">
          Lưu ý: Trong 3 cầu phụ (Đại nhãn tử, Tiểu lộ, Gián lộ), màu đỏ nghĩa là đại lộ đang lặp nhịp đều, màu xanh là đang đổi nhịp. Màu không chỉ Cái hay Con, và không báo trước ván sau: mọi ván đều độc lập.
        </p>
      </div>
    </Dialog>
  );
}
