import { useSettings } from '../../store/settingsStore';
import { ChipStack } from '../../ui/kit/ChipThrow';
import { Icon } from '../../ui/kit/Icon';
import { BET_LABELS, type BetType, SIDE_BETS, type TableType, payoutLabel } from '../engine/baccarat.config';
import type { Bets, Outcome } from '../engine/payouts';
import { BET_GUIDES } from '../explain/betInfo';

/** Ba cửa chính: màu ngữ nghĩa cố định Con = chàm, Hòa = ngọc, Cái = son. */
const MAIN_STYLE: Record<'player' | 'tie' | 'banker', string> = {
  player: 'bg-[linear-gradient(160deg,#27407a,#1a2c57)] text-[#e3ebff] border-[#5f86d6]/60',
  tie: 'bg-[linear-gradient(160deg,#1d5a46,#133d30)] text-[#ddf3ea] border-[#5fb393]/60',
  banker: 'bg-[linear-gradient(160deg,#7a2418,#561810)] text-[#ffe6df] border-[#d9624a]/60',
};

function Spot({
  bet,
  amount,
  outcome,
  table,
  main,
  disabled,
  onPlace,
  onInfo,
  chipDelay,
}: {
  bet: BetType;
  amount: number;
  outcome: Outcome | null;
  table: TableType;
  main?: boolean;
  disabled: boolean;
  onPlace: (b: BetType, el: HTMLElement) => void;
  onInfo?: (b: BetType) => void;
  chipDelay: number;
}) {
  const showLearn = useSettings((s) => s.bacExplain);
  const guide = BET_GUIDES[bet];
  const edgeVal = bet === 'banker' && table === 'noCommission' && guide.refEdgeNoCommission !== undefined ? guide.refEdgeNoCommission : guide.refEdge;
  const edgeText = `Nhà cái lợi ${(edgeVal * 100).toFixed(2).replace('.', ',')}%`;
  const style = main ? MAIN_STYLE[bet as 'player' | 'tie' | 'banker'] : 'bg-then-2 text-trung border-line/12';
  const state = outcome === 'win' ? 'o-thang' : outcome === 'lose' ? 'o-thua' : '';
  return (
    <div className="relative min-h-[52px] min-w-0">
      <button
        type="button"
        disabled={disabled}
        data-wide={main ? '1' : undefined}
        onClick={(e) => onPlace(bet, e.currentTarget)}
        className={`o-cuoc relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-xl border px-1.5 text-center disabled:cursor-default ${style} ${state}`}
        aria-label={`Đặt cửa ${BET_LABELS[bet]}, trả ${payoutLabel(bet, table)}${amount ? `, đang đặt ${amount} vàng` : ''}${outcome === 'win' ? ', cửa này thắng' : ''}`}
      >
        {outcome === 'win' && (
          <span className={`nhan-thang absolute right-1.5 z-[4] rounded-full bg-[#fde7a6] font-bold text-[#3a2410] shadow-[0_2px_8px_rgba(0,0,0,0.4)] ${main ? 'top-2 px-3 py-0.5 text-[14px]' : 'top-1 px-2 text-[12px]'}`}>
            Thắng
          </span>
        )}
        <span
          className={`font-display font-bold leading-[1.05] ${main ? 'text-[clamp(22px,3.6vw,38px)]' : 'text-[clamp(13px,1.25vw,16px)]'}`}
        >
          {BET_LABELS[bet]}
        </span>
        <span className={`mt-0.5 tabular leading-tight opacity-85 ${main ? 'text-[clamp(13px,1.3vw,16px)]' : 'text-[12px]'}`}>{payoutLabel(bet, table)}</span>
        {main && bet === 'banker' && table === 'noCommission' && <span className="text-[12px] opacity-75">Cái thắng 6 điểm trả 0,5:1</span>}
        {main && showLearn && <span className="mt-1 hidden rounded-full bg-black/30 px-2.5 py-0.5 text-[12px] font-medium sm:inline-block">{edgeText}</span>}
        {amount > 0 && <ChipStack amount={amount} wide={main} delayMs={chipDelay} />}
      </button>
      {onInfo && (
        <button
          type="button"
          onClick={() => onInfo(bet)}
          className="absolute left-0.5 top-0.5 grid h-8 w-8 place-items-center rounded-full text-current opacity-60 transition hover:opacity-100"
          aria-label={`Luật và tỉ lệ của cửa ${BET_LABELS[bet]}`}
        >
          <Icon name="info" size={16} />
        </button>
      )}
    </div>
  );
}

export function BetBoard({
  bets,
  outcomes,
  table,
  disabled,
  onPlace,
  onInfo,
  chipDelay = 0,
}: {
  bets: Bets;
  outcomes: Partial<Record<BetType, Outcome>> | null;
  table: TableType;
  disabled: boolean;
  onPlace: (b: BetType, el: HTMLElement) => void;
  onInfo?: (b: BetType) => void;
  /** Chờ phỉnh bay tới rồi mới hiện lá trên cùng của chồng. */
  chipDelay?: number;
}) {
  const props = (b: BetType) => ({
    bet: b,
    amount: bets[b] ?? 0,
    outcome: outcomes?.[b] ?? null,
    table,
    disabled,
    onPlace,
    onInfo,
    chipDelay,
  });
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="grid flex-[3] grid-cols-[1fr_0.72fr_1fr] gap-2">
        <Spot {...props('player')} main />
        <Spot {...props('tie')} main />
        <Spot {...props('banker')} main />
      </div>
      <div className="grid flex-[2] grid-cols-3 gap-1.5 sm:grid-cols-5 xl:grid-cols-9">
        {SIDE_BETS.map((b) => (
          <Spot key={b} {...props(b)} />
        ))}
      </div>
    </div>
  );
}
