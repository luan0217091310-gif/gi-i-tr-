import { type ReactNode, useEffect, useState } from 'react';
import { formatGold, parseGoldInput, shortGold } from '../ui/format';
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
export function BuyInDialog({ title = 'Mang bao nhiêu vàng vào bàn?', balance, minimum, initial, extra, confirmLabel = 'Vào bàn', onConfirm, onCancel }: Props) {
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

  const tooLow = amount < minimum;
  const tooHigh = amount > balance;
  const notEnough = balance < minimum;
  const error = notEnough
    ? `Ví chỉ có ${formatGold(balance)} vàng, chưa đủ mức tối thiểu ${formatGold(minimum)}.`
    : tooLow
      ? `Tối thiểu ${formatGold(minimum)} vàng.`
      : tooHigh
        ? 'Không được vượt số dư ví.'
        : null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-3" role="dialog" aria-modal="true">
      <div className="panel max-h-[96vh] w-full max-w-md overflow-y-auto rounded-2xl p-4 text-white scroll-thin sm:p-5">
        <h2 className="mb-3 text-center text-xl font-extrabold text-amber-300">{title}</h2>
        {extra && <div className="mb-3">{extra}</div>}
        <div className="mb-2 grid grid-cols-3 gap-2">
          {WALLET_CONFIG.quickBuyIns.map((q) => (
            <button
              key={q}
              type="button"
              disabled={q > balance}
              onClick={() => setBoth(q)}
              className={`min-h-[44px] rounded-xl text-base font-bold ${amount === q ? 'btn-primary' : 'btn-secondary'}`}
            >
              {shortGold(q)}
            </button>
          ))}
          <button type="button" onClick={() => setBoth(balance)} className={`min-h-[44px] rounded-xl text-base font-bold ${amount === balance ? 'btn-primary' : 'btn-secondary'}`}>
            Tất cả
          </button>
        </div>
        <label className="mb-1 block text-sm text-slate-300" htmlFor="buyin-input">
          Số vàng mang vào
        </label>
        <input
          id="buyin-input"
          inputMode="numeric"
          className="mb-3 min-h-[44px] w-full rounded-xl border border-amber-300/40 bg-black/40 px-3 text-right text-2xl font-bold text-amber-200 outline-none focus:border-amber-300"
          value={text}
          onChange={(e) => {
            const v = parseGoldInput(e.target.value);
            setAmount(v);
            setText(v ? formatGold(v) : '');
          }}
          onBlur={() => setBoth(amount)}
        />
        <input
          type="range"
          min={Math.min(minimum, balance)}
          max={Math.max(balance, 1)}
          step={1000}
          value={Math.min(Math.max(amount, minimum), balance)}
          onChange={(e) => setBoth(Number(e.target.value))}
          className="mb-2 h-11 w-full accent-amber-400"
          aria-label="Thanh trượt số vàng"
        />
        <div className="mb-1 flex justify-between text-sm text-slate-300">
          <span>Tối thiểu: {formatGold(minimum)}</span>
          <span>Ví: {formatGold(balance)}</span>
        </div>
        <div className="mb-3 text-center text-base">
          Còn lại trong ví: <b className="text-amber-300">{formatGold(Math.max(0, balance - Math.min(amount, balance)))}</b> vàng
        </div>
        {error && <div className="mb-3 rounded-lg bg-red-900/50 px-3 py-2 text-center text-sm text-red-100">{error}</div>}
        <div className="flex gap-2">
          <button type="button" className="btn-secondary min-h-[48px] flex-1 rounded-xl text-lg font-bold" onClick={onCancel}>
            Huỷ
          </button>
          <button type="button" className="btn-primary min-h-[48px] flex-[2] rounded-xl text-lg font-extrabold" disabled={!!error || amount <= 0} onClick={() => onConfirm(amount)}>
            {confirmLabel}
          </button>
        </div>
        <p className="mt-3 text-center text-xs text-white/50">Trò chơi giải trí – vàng ảo không có giá trị quy đổi.</p>
      </div>
    </div>
  );
}
