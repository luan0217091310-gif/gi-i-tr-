import { ChipStack } from '../../ui/kit/ChipThrow';
import { TAIXIU_CONFIG, type TaiXiuBetType } from '../engine/taixiu.config';
import { type TaiXiuBets, type TaiXiuRoll, betRatioForRoll } from '../engine/taixiu';
import { Dice3D } from './Dice3D';

const TOTALS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17] as const;
const FACES = [1, 2, 3, 4, 5, 6] as const;

function Spot({
  bet,
  amount,
  win,
  settled,
  disabled,
  onPlace,
  className,
  label,
  wide,
  chipDelay,
  children,
}: {
  bet: TaiXiuBetType;
  amount: number;
  win: boolean;
  settled: boolean;
  disabled: boolean;
  onPlace: (b: TaiXiuBetType, el: HTMLElement) => void;
  className: string;
  label: string;
  wide?: boolean;
  chipDelay: number;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      data-wide={wide ? '1' : undefined}
      onClick={(e) => onPlace(bet, e.currentTarget)}
      aria-label={`${label}${amount ? `, đang đặt ${amount} vàng` : ''}${win ? ', cửa này thắng' : ''}`}
      className={`o-cuoc relative flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border text-center disabled:cursor-default ${className} ${
        win ? 'o-thang' : settled ? 'o-thua' : ''
      }`}
    >
      {win && (
        <span className="nhan-thang absolute right-1 top-1 z-[4] rounded-full bg-[#fde7a6] px-2 text-[12px] font-bold text-[#3a2410] shadow-[0_2px_8px_rgba(0,0,0,0.4)]">
          Thắng
        </span>
      )}
      {children}
      {amount > 0 && <ChipStack amount={amount} wide={wide} delayMs={chipDelay} />}
    </button>
  );
}

/** Bàn đặt cửa Tài Xỉu: Tài/Xỉu lớn, Chẵn/Lẻ/Bão, 14 ô tổng điểm, 6 ô mặt xúc xắc. */
export function TaiXiuBoard({
  bets,
  roll,
  disabled,
  onPlace,
  chipDelay = 0,
}: {
  bets: TaiXiuBets;
  /** Kết quả đã mở (null khi chưa mở) để làm sáng ô thắng. */
  roll: TaiXiuRoll | null;
  disabled: boolean;
  onPlace: (b: TaiXiuBetType, el: HTMLElement) => void;
  /** Chờ phỉnh bay tới rồi mới hiện lá trên cùng của chồng. */
  chipDelay?: number;
}) {
  const p = (bet: TaiXiuBetType, label: string) => ({
    bet,
    label,
    amount: bets[bet] ?? 0,
    win: !!roll && betRatioForRoll(bet, roll) > 0,
    settled: !!roll,
    disabled,
    onPlace,
    chipDelay,
  });
  const pay = (k: string) => `${TAIXIU_CONFIG.payouts[k]}:1`;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Spot {...p('tai', 'Tài, tổng 11 đến 17, trả 1:1')} wide className="min-h-[104px] border-[#d9624a]/60 bg-[linear-gradient(160deg,#7a2418,#561810)] text-[#ffe6df]">
          <span className="font-display text-[clamp(34px,4.4vw,52px)] font-bold leading-none">Tài</span>
          <span className="mt-1 text-[14px] opacity-85">Tổng 11–17, trả 1:1</span>
        </Spot>
        <Spot {...p('xiu', 'Xỉu, tổng 4 đến 10, trả 1:1')} wide className="min-h-[104px] border-[#5f86d6]/60 bg-[linear-gradient(160deg,#27407a,#1a2c57)] text-[#e3ebff]">
          <span className="font-display text-[clamp(34px,4.4vw,52px)] font-bold leading-none">Xỉu</span>
          <span className="mt-1 text-[14px] opacity-85">Tổng 4–10, trả 1:1</span>
        </Spot>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Spot {...p('even', 'Chẵn, trả 1:1')} className="min-h-[62px] border-line/12 bg-then-2 text-trung">
          <span className="font-display text-[22px] font-bold leading-none">Chẵn</span>
          <span className="text-[13px] text-tro">1:1</span>
        </Spot>
        <Spot {...p('odd', 'Lẻ, trả 1:1')} className="min-h-[62px] border-line/12 bg-then-2 text-trung">
          <span className="font-display text-[22px] font-bold leading-none">Lẻ</span>
          <span className="text-[13px] text-tro">1:1</span>
        </Spot>
        <Spot {...p('anyTriple', 'Bão bất kỳ, ba viên giống nhau, trả 30:1')} className="min-h-[62px] border-[#4fae8a]/50 bg-[linear-gradient(160deg,#1d5a46,#133d30)] text-[#ddf3ea]">
          <span className="font-display text-[22px] font-bold leading-none">Bão</span>
          <span className="text-[13px] opacity-85">Ba viên giống nhau, 30:1</span>
        </Spot>
      </div>

      <div>
        <h3 className="mb-1.5 mt-3 text-[14px] font-semibold text-tro">Đoán đúng tổng điểm</h3>
        <div className="grid grid-cols-7 gap-1.5">
          {TOTALS.map((t) => (
            <Spot key={t} {...p(`total${t}` as TaiXiuBetType, `Tổng ${t}, trả ${pay(`total${t}`)}`)} className="min-h-[58px] border-line/10 bg-then-2 text-trung">
              <span className="font-display text-[22px] font-bold leading-none tabular">{t}</span>
              <span className="text-[12px] tabular text-tro">{pay(`total${t}`)}</span>
            </Spot>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-1.5 mt-3 text-[14px] font-semibold text-tro">Đoán mặt xuất hiện (ra 1 viên trả 1:1, 2 viên 2:1, 3 viên 3:1)</h3>
        <div className="grid grid-cols-6 gap-1.5">
          {FACES.map((f) => (
            <Spot key={f} {...p(`single${f}` as TaiXiuBetType, `Mặt ${f}`)} className="min-h-[64px] border-line/10 bg-then-2 text-trung">
              <Dice3D value={f} size={34} />
            </Spot>
          ))}
        </div>
      </div>
    </div>
  );
}
