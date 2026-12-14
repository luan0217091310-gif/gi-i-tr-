import type { MutableRefObject } from 'react';
import { playSfx } from '../../audio/sound';
import { Chip } from '../../baccarat/ui/Chip';
import { STANDARD_CHIPS } from '../../shared/vip';
import { formatGold } from '../format';

/** Phỉnh đang cầm: một mệnh giá, hoặc "Tất tay" (đặt hết số vàng còn được phép vào cửa chạm tới). */
export type ChipPick = number | 'all';

export type ChipRefs = MutableRefObject<Partial<Record<string, HTMLButtonElement | null>>>;

/**
 * Khay phỉnh dùng chung cho mọi bàn: 7 mệnh giá + Tất tay. Trên điện thoại 360–390px cả 8 phỉnh nằm gọn một hàng
 * (cỡ phỉnh co theo bề ngang màn), không phải cuộn ngang. Phỉnh lớn hơn số dư thì mờ đi.
 */
export function ChipRail({
  value,
  onChange,
  balance,
  refs,
  allInHint,
}: {
  value: ChipPick;
  onChange: (v: ChipPick) => void;
  balance: number;
  refs: ChipRefs;
  /** Giải thích ngắn khi chọn Tất tay (hạn mức bàn). */
  allInHint?: string;
}) {
  const pick = (v: ChipPick) => {
    onChange(v);
    playSfx('select');
  };
  const size = 'h-[clamp(36px,10.2vw,56px)] w-[clamp(36px,10.2vw,56px)]';
  return (
    <div className="flex min-w-0 items-center gap-1 overflow-x-auto px-0.5 pb-1.5 pt-3 scroll-thin sm:gap-1.5 sm:px-1" role="radiogroup" aria-label="Chọn phỉnh">
      {STANDARD_CHIPS.map((c) => {
        const off = c > balance;
        return (
          <button
            key={c}
            ref={(el) => {
              refs.current[String(c)] = el;
            }}
            type="button"
            role="radio"
            aria-checked={value === c}
            aria-label={`Phỉnh ${formatGold(c)}`}
            disabled={off}
            onClick={() => pick(c)}
            className={`phinh shrink-0 ${size}`}
          >
            <Chip value={c} selected={value === c && !off} />
          </button>
        );
      })}
      <button
        ref={(el) => {
          refs.current.all = el;
        }}
        type="button"
        role="radio"
        aria-checked={value === 'all'}
        aria-label={`Tất tay: đặt hết số vàng còn được phép vào cửa bạn chạm${allInHint ? `. ${allInHint}` : ''}`}
        title={allInHint}
        disabled={balance <= 0}
        onClick={() => pick('all')}
        className={`phinh shrink-0 ${size}`}
      >
        <Chip value={1_000_000} label={'Tất\ntay'} selected={value === 'all'} />
      </button>
    </div>
  );
}

/** Phần tử phỉnh trên khay để ném từ đó bay vào ô cược. */
export function chipEl(refs: ChipRefs, pick: ChipPick): HTMLButtonElement | null | undefined {
  return refs.current[String(pick)];
}
