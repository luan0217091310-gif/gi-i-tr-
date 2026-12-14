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
      className={`flex min-w-0 flex-1 ${compact ? 'flex-col items-center justify-center gap-0.5 py-1 text-[10px]' : 'min-h-[34px] items-center justify-between gap-1 px-2 py-1 text-xs'} rounded-lg border font-bold transition ${
        active
          ? isB
            ? 'border-red-300 bg-red-600/45 text-white ring-2 ring-amber-300'
            : 'border-blue-300 bg-blue-600/45 text-white ring-2 ring-amber-300'
          : isB
            ? 'border-red-400/50 bg-red-950/50 text-red-100 hover:bg-red-900/50'
            : 'border-blue-400/50 bg-blue-950/50 text-blue-100 hover:bg-blue-900/50'
      }`}
      title={`Mô phỏng bảng cầu phụ nếu ván sau ra ${isB ? 'Cái' : 'Con'} (chỉ là mô phỏng bảng cầu, không dự đoán kết quả)`}
    >
      <span className="whitespace-nowrap">{isB ? 'Hỏi Cái' : 'Hỏi Con'}</span>
      <span className="flex shrink-0 items-center gap-0.5 rounded bg-white/90 px-1 py-0.5">
        <DerivedSymbol kind="bigEye" color={pred.bigEye} size={compact ? 9 : 13} />
        <DerivedSymbol kind="small" color={pred.small} size={compact ? 9 : 13} />
        <DerivedSymbol kind="cockroach" color={pred.cockroach} size={compact ? 9 : 13} />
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
    <div className="flex h-full flex-col gap-1.5 overflow-y-auto pr-0.5 scroll-thin">
      <div className="flex items-center gap-1">
        <AskButton side="B" active={ask === 'B'} pred={base.askBanker} onClick={() => toggleAsk('B')} compact />
        <AskButton side="P" active={ask === 'P'} pred={base.askPlayer} onClick={() => toggleAsk('P')} compact />
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            className="btn-secondary grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-extrabold"
            title="Phóng to 5 bảng cầu"
            aria-label="Phóng to 5 bảng cầu"
          >
            ⤢
          </button>
        )}
      </div>

      <div>
        <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold text-amber-200" title="Ghi chuỗi thắng liên tiếp theo cột; đổi bên sang cột mới">
          <span>Đại lộ</span>
          {base.big.leadingTies > 0 && <span className="text-emerald-300">Hoà đầu: {base.big.leadingTies}</span>}
        </div>
        <BigRoadGrid cells={base.big.cells} colsUsed={base.big.cols} preview={bigPreview} minCols={18} cellPx={16} />
      </div>

      <div>
        <div className="mb-0.5 text-[11px] font-bold text-amber-200" title="Ghi tuần tự từng ván từ trên xuống dưới, mỗi cột 6 ván">
          Bảng hạt (Châu Bàn Tử)
        </div>
        <BeadPlateGrid cells={base.bead} minCols={15} cellPx={18} />
      </div>

      <div className="grid grid-cols-1 gap-1.5">
        <div>
          <div className="mb-0.5 text-[11px] font-bold text-slate-200" title="So sánh độ đều của Đại lộ với cột cách 1 cột (k = 1)">
            Đại nhãn tử
          </div>
          <DerivedRoadGrid kind="bigEye" cells={base.bigEye.cells} colsUsed={base.bigEye.cols} preview={eyePreview} minCols={20} cellPx={12} />
        </div>
        <div>
          <div className="mb-0.5 text-[11px] font-bold text-slate-200" title="So sánh độ đều của Đại lộ với cột cách 2 cột (k = 2)">
            Tiểu lộ
          </div>
          <DerivedRoadGrid kind="small" cells={base.small.cells} colsUsed={base.small.cols} preview={smallPreview} minCols={20} cellPx={12} />
        </div>
        <div>
          <div className="mb-0.5 text-[11px] font-bold text-slate-200" title="So sánh độ đều của Đại lộ với cột cách 3 cột (k = 3)">
            Gián lộ
          </div>
          <DerivedRoadGrid kind="cockroach" cells={base.cockroach.cells} colsUsed={base.cockroach.cols} preview={cockPreview} minCols={20} cellPx={12} />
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
          <div className="flex gap-2 rounded-lg bg-black/30 px-2.5 py-1.5 text-xs font-bold">
            <span className="text-red-300">Cái {base.stats.banker}</span>
            <span className="text-blue-300">Con {base.stats.player}</span>
            <span className="text-emerald-300">Hòa {base.stats.tie}</span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[auto_1fr]">
          <div>
            <div className="mb-1 text-xs font-bold text-amber-200">1. Bảng hạt (Châu Bàn Tử)</div>
            <BeadPlateGrid cells={base.bead} minCols={8} cellPx={24} />
          </div>
          <div>
            <div className="mb-1 text-xs font-bold text-amber-200">2. Đại lộ (Big Road)</div>
            <BigRoadGrid cells={base.big.cells} colsUsed={base.big.cols} preview={bigPreview} minCols={16} cellPx={24} />
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <div>
            <div className="mb-1 text-xs font-bold text-slate-200">3. Đại nhãn tử</div>
            <DerivedRoadGrid kind="bigEye" cells={base.bigEye.cells} colsUsed={base.bigEye.cols} preview={eyePreview} minCols={12} cellPx={16} />
          </div>
          <div>
            <div className="mb-1 text-xs font-bold text-slate-200">4. Tiểu lộ</div>
            <DerivedRoadGrid kind="small" cells={base.small.cells} colsUsed={base.small.cols} preview={smallPreview} minCols={12} cellPx={16} />
          </div>
          <div>
            <div className="mb-1 text-xs font-bold text-slate-200">5. Gián lộ</div>
            <DerivedRoadGrid kind="cockroach" cells={base.cockroach.cells} colsUsed={base.cockroach.cols} preview={cockPreview} minCols={12} cellPx={16} />
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Lưu ý: Trong 3 cầu phụ (Đại nhãn tử, Tiểu lộ, Gián lộ), màu Đỏ nghĩa là shoe lặp lại đều đặn, màu Xanh nghĩa là đang đổi nhịp — không biểu thị Cái hay Con. Mọi ván đều độc lập.
        </p>
      </div>
    </Dialog>
  );
}
