import { type ReactNode, useEffect, useState } from 'react';
import { Dialog } from '../ui/components/Dialog';
import { formatGold, parseGoldInput, shortGold } from '../ui/format';
import { CoinMark } from '../ui/kit/Icon';
import { WALLET_CONFIG } from './wallet.config';

interface Props {
  title?: string;
  balance: number;
  minimum: number;
  /** Giá trị gợi ý ban đầu. */
  initial?: number;
  /** Lựa chọn riêng của game (mức cược B / loại bàn) đặt phía trên. */
  extra?: ReactNode;
  confirmLabel?: string;
  onConfirm: (amount: number) => void;
  onCancel: () => void;
}

/** "Mang bao nhiêu vàng vào bàn?" — chọn nhanh, nhập tự do (tự thêm dấu chấm), thanh trượt. */
export function BuyInDialog({ title = 'Mang vàng vào bàn', balance, minimum, initial, extra, confirmLabel = 'Vào bàn', onConfirm, onCancel }: Props) {
  const clampDefault = Math.min(balance, Math.max(minimum, initial ?? Math.min(balance, 200_000)));
  const [amount, setAmount] = useState(clampDefault);
  const [text, setText] = useState(formatGold(clampDefault));

  useEffect(() => {
    // mức tối thiểu đổi (vd đổi mức cược) → kéo lên nếu cần
    if (amount < minimum && minimum <= balance) {
      setAmount(minimum);
      setText(formatGold(minimum));
    }
  }, [minimum, balance, amount]);

  const setBoth = (v: number) => {
    const c = Math.max(0, Math.min(balance, Math.floor(v)));
    setAmount(c);
    setText(formatGold(c));
  };

  const notEnough = balance < minimum;
  const error = notEnough
    ? `Ví có ${formatGold(balance)} vàng, chưa đủ mức tối thiểu ${formatGold(minimum)}.`
    : amount < minimum
      ? `Mang ít nhất ${formatGold(minimum)} vàng.`
      : amount > balance
        ? `Ví chỉ có ${formatGold(balance)} vàng.`
        : null;
  const quick = [...WALLET_CONFIG.quickBuyIns.filter((q) => q >= minimum), balance];
  const sliderMin = Math.min(minimum, balance);
  const sliderMax = Math.max(balance, 1);
  const sliderVal = Math.min(Math.max(amount, minimum), balance);
  const pct = sliderMax > sliderMin ? ((sliderVal - sliderMin) / (sliderMax - sliderMin)) * 100 : 100;

  return (
    <Dialog title={title} onClose={onCancel}>
      {extra && <div className="mb-5">{extra}</div>}

      <label className="mb-2 block text-sm font-semibold text-trung" htmlFor="buyin-input">
        Số vàng mang vào
      </label>
      <div className={`flex items-center gap-3 rounded-2xl border bg-then px-4 ${error ? 'border-son-sang' : 'border-vang/40 focus-within:border-vang'}`}>
        <CoinMark size={26} />
        <input
          id="buyin-input"
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby="buyin-msg"
          className="min-h-[64px] w-full bg-transparent text-right font-display text-[34px] font-bold tabular text-vang outline-none"
          value={text}
          onChange={(e) => {
            const v = parseGoldInput(e.target.value);
            setAmount(v);
            setText(v ? formatGold(v) : '');
          }}
          onBlur={() => setBoth(amount)}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {quick.map((q, i) => {
          const isAll = i === quick.length - 1;
          const on = amount === q;
          return (
            <button
              key={isAll ? 'all' : q}
              type="button"
              disabled={q > balance || q < minimum}
              onClick={() => setBoth(q)}
              aria-pressed={on}
              className={`min-h-[44px] min-w-[64px] flex-1 rounded-xl border px-3 text-[15px] font-semibold transition disabled:opacity-35 ${
                on ? 'border-vang bg-vang/15 text-vang' : 'border-line/12 bg-then-3 text-trung hover:border-line/25'
              }`}
            >
              {isAll ? 'Tất cả' : shortGold(q)}
            </button>
          );
        })}
      </div>

      <input
        type="range"
        min={sliderMin}
        max={sliderMax}
        step={1000}
        value={sliderVal}
        onChange={(e) => setBoth(Number(e.target.value))}
        className="range-vang mt-5 h-11 w-full"
        style={{ ['--pct' as string]: `${pct}%` }}
        aria-label="Kéo để chọn số vàng"
      />

      <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-tro">Tối thiểu</dt>
          <dd className="font-semibold tabular text-trung">{formatGold(minimum)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-tro">Còn lại trong ví</dt>
          <dd className="font-semibold tabular text-trung">{formatGold(Math.max(0, balance - Math.min(amount, balance)))}</dd>
        </div>
      </dl>

      <p id="buyin-msg" role={error ? 'alert' : undefined} className={`mt-3 min-h-[20px] text-sm ${error ? 'font-medium text-son-sang' : 'text-tro'}`}>
        {error ?? ' '}
      </p>

      <div className="mt-3 flex gap-2">
        <button type="button" className="btn-secondary min-h-[52px] flex-1 rounded-xl text-base font-semibold" onClick={onCancel}>
          Huỷ
        </button>
        <button type="button" className="btn-primary min-h-[52px] flex-[2] rounded-xl text-[17px] font-bold" disabled={!!error || amount <= 0} onClick={() => onConfirm(amount)}>
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
