import { motion } from 'framer-motion';
import { useSettings } from '../../store/settingsStore';
import { shortGold } from '../../ui/format';
import { BET_LABELS, type BetType, SIDE_BETS, type TableType, payoutLabel } from '../engine/baccarat.config';
import type { Bets, Outcome } from '../engine/payouts';
import { BET_GUIDES } from '../explain/betInfo';
import { Chip } from './Chip';

const MAIN_STYLE: Record<'player' | 'tie' | 'banker', string> = {
  player: 'border-blue-400 bg-blue-700/35 text-blue-100',
  tie: 'border-emerald-400 bg-emerald-700/35 text-emerald-100',
  banker: 'border-red-400 bg-red-700/35 text-red-100',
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
}: {
  bet: BetType;
  amount: number;
  outcome: Outcome | null;
  table: TableType;
  main?: boolean;
  disabled: boolean;
  onPlace: (b: BetType) => void;
  onInfo?: (b: BetType) => void;
}) {
  const showLearn = useSettings((s) => s.bacExplain);
  const guide = BET_GUIDES[bet];
  const edgeVal = bet === 'banker' && table === 'noCommission' && guide.refEdgeNoCommission !== undefined ? guide.refEdgeNoCommission : guide.refEdge;
  const edgeText = `Lợi thế nhà cái ~${(edgeVal * 100).toFixed(2).replace('.', ',')}%`;
  const style = main ? MAIN_STYLE[bet as 'player' | 'tie' | 'banker'] : 'border-amber-200/40 bg-black/25 text-amber-50';
  const glow = outcome === 'win' ? 'ring-4 ring-amber-300 shadow-[0_0_18px_4px_rgba(252,211,77,0.65)]' : outcome === 'lose' && amount > 0 ? 'opacity-55' : '';
  return (
    <div className="relative min-h-[44px] min-w-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onPlace(bet)}
        className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-xl border-2 px-1 text-center transition active:scale-[0.97] disabled:cursor-default ${!main && onInfo ? 'pt-3' : ''} ${style} ${glow}`}
        aria-label={`Đặt cửa ${BET_LABELS[bet]}, trả ${payoutLabel(bet, table)}${amount ? `, đang đặt ${amount}` : ''}`}
      >
        <span className={`font-extrabold leading-tight ${main ? 'text-[clamp(15px,3.2vmin,30px)] tracking-wider' : 'text-[clamp(10px,1.8vmin,15px)]'}`}>{BET_LABELS[bet]}</span>
        <span className={`leading-tight opacity-85 ${main ? 'text-[clamp(11px,1.9vmin,16px)]' : 'text-[clamp(9px,1.5vmin,12px)]'}`}>{payoutLabel(bet, table)}</span>
        {main && bet === 'banker' && table === 'noCommission' && <span className="text-[clamp(9px,1.4vmin,12px)] opacity-75">Cái thắng 6 điểm: 0,5:1</span>}
        {main && showLearn && (
          <span className="mt-0.5 hidden rounded-full bg-black/35 px-2 py-0.5 text-[clamp(9px,1.35vmin,11px)] font-semibold text-amber-200/90 sm:inline-block">
            {edgeText}
          </span>
        )}
        {amount > 0 && (
          <motion.span
            key={amount}
            initial={{ scale: 1.4, y: -6 }}
            animate={{ scale: 1, y: 0 }}
            className={`absolute ${main ? 'bottom-1 right-1 h-[clamp(26px,6vmin,44px)]' : 'right-0.5 top-0.5 h-[clamp(20px,4vmin,30px)]'} flex aspect-square items-center`}
          >
            <Chip value={amount} label={shortGold(amount)} />
          </motion.span>
        )}
      </button>
      {onInfo && (
        <button
          type="button"
          onClick={() => onInfo(bet)}
          className="absolute left-1 top-1 grid h-5 w-5 place-items-center rounded-full border border-amber-300/40 bg-slate-950/80 text-[10px] font-extrabold text-amber-200 transition hover:bg-amber-400 hover:text-amber-950"
          aria-label={`Thông tin cửa ${BET_LABELS[bet]}`}
          title={`Xem luật & lợi thế nhà cái của ${BET_LABELS[bet]}`}
        >
          i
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
}: {
  bets: Bets;
  outcomes: Partial<Record<BetType, Outcome>> | null;
  table: TableType;
  disabled: boolean;
  onPlace: (b: BetType) => void;
  onInfo?: (b: BetType) => void;
}) {
  const props = (b: BetType) => ({
    bet: b,
    amount: bets[b] ?? 0,
    outcome: outcomes?.[b] ?? null,
    table,
    disabled,
    onPlace,
    onInfo,
  });
  return (
    <div className="flex h-full flex-col gap-[clamp(4px,1vmin,8px)]">
      <div className="grid flex-[2] grid-cols-5 gap-[clamp(3px,0.8vmin,6px)] sm:grid-cols-9">
        {SIDE_BETS.map((b) => (
          <Spot key={b} {...props(b)} />
        ))}
      </div>
      <div className="grid flex-[3] grid-cols-[1fr_0.7fr_1fr] gap-[clamp(4px,1vmin,8px)]">
        <Spot {...props('player')} main />
        <Spot {...props('tie')} main />
        <Spot {...props('banker')} main />
      </div>
    </div>
  );
}
