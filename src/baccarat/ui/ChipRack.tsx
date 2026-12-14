import { formatGold } from '../../ui/format';
import { BACCARAT_CONFIG } from '../engine/baccarat.config';
import { Chip } from './Chip';

/** Khay chip + các nút Hoàn tác / Xoá cược / Cược lại / x2 / CHIA BÀI. */
export function ChipRack({
  tableGold,
  stake,
  chip,
  busy,
  canRebet,
  onChip,
  onUndo,
  onClear,
  onRebet,
  onDouble,
  onDeal,
}: {
  tableGold: number;
  stake: number;
  chip: number;
  busy: boolean;
  canRebet: boolean;
  onChip: (v: number) => void;
  onUndo: () => void;
  onClear: () => void;
  onRebet: () => void;
  onDouble: () => void;
  onDeal: () => void;
}) {
  const chips = BACCARAT_CONFIG.chips.slice(0, 6);
  const canAffordAny = chips.some((c) => c <= tableGold);
  const btn = 'btn-secondary min-h-[44px] rounded-xl px-[clamp(6px,1.2vmin,14px)] text-[clamp(11px,1.8vmin,15px)] font-bold disabled:opacity-40';
  return (
    <div className="flex h-full flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <div className="flex min-w-0 items-center gap-[clamp(3px,0.7vmin,8px)] overflow-x-auto py-0.5 scroll-thin" role="radiogroup" aria-label="Chọn chip">
        {!canAffordAny && <span className="text-sm font-semibold text-amber-200">Hết vàng trên bàn — bấm “+ Thêm vàng”.</span>}
        {chips.map((c) => {
          const disabledChip = c > tableGold;
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={chip === c}
              aria-label={`Chip ${formatGold(c)}`}
              disabled={disabledChip}
              onClick={() => onChip(c)}
              className={`h-[clamp(44px,8.5vmin,62px)] w-[clamp(44px,8.5vmin,62px)] shrink-0 rounded-full transition ${
                disabledChip
                  ? 'cursor-not-allowed opacity-30 grayscale'
                  : chip === c
                    ? '-translate-y-1 scale-105 drop-shadow-[0_4px_10px_rgba(250,204,21,0.45)]'
                    : 'opacity-90 hover:opacity-100'
              }`}
            >
              <Chip value={c} selected={chip === c && !disabledChip} />
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-[clamp(3px,0.8vmin,8px)]">
        <button type="button" className={btn} disabled={busy || stake === 0} onClick={onUndo} title="Hoàn tác chip vừa đặt">
          ↶ Hoàn tác
        </button>
        <button type="button" className={btn} disabled={busy || stake === 0} onClick={onClear}>
          Xoá cược
        </button>
        <button type="button" className={btn} disabled={busy || !canRebet} onClick={onRebet} title="Đặt lại như ván trước">
          Cược lại
        </button>
        <button type="button" className={btn} disabled={busy || stake === 0} onClick={onDouble}>
          x2
        </button>
        <button
          type="button"
          className="btn-primary btn-glow min-h-[44px] rounded-xl px-[clamp(10px,2.2vmin,26px)] text-[clamp(14px,2.4vmin,20px)] font-extrabold disabled:opacity-50"
          disabled={busy}
          onClick={onDeal}
        >
          CHIA BÀI
        </button>
      </div>
    </div>
  );
}
