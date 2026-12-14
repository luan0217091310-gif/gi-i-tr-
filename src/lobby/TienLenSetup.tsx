import { useState } from 'react';
import { type BotLevel, LEVEL_LABELS } from '../ai/types';
import type { EndMode, PlayerCount } from '../engine/rules.config';
import type { TableConfig } from '../store/gameStore';
import { Dialog, Segmented } from '../ui/components/Dialog';
import { formatGold } from '../ui/format';
import { BuyInDialog } from '../wallet/BuyInDialog';
import { WALLET_CONFIG } from '../wallet/wallet.config';
import { minBuyIn } from '../wallet/walletLogic';
import { useWallet } from '../wallet/walletStore';

/** Bấm Chơi → chọn tuỳ chọn bàn → hộp thoại mang vàng vào bàn. */
export function TienLenSetup({ initialMode = 'quick', onCancel, onEnter }: { initialMode?: 'quick' | 'practice'; onCancel: () => void; onEnter: (c: TableConfig, amount: number) => void }) {
  const balance = useWallet((w) => w.balance);
  const [step, setStep] = useState<'options' | 'buyin'>('options');
  const [mode, setMode] = useState<'quick' | 'practice'>(initialMode);
  const [n, setN] = useState<PlayerCount>(4);
  const [level, setLevel] = useState<BotLevel>('medium');
  const [endMode, setEndMode] = useState<EndMode>('ranking');
  const [bet, setBet] = useState<number>(WALLET_CONFIG.tienLen.bets[0]);

  if (step === 'options') {
    return (
      <Dialog title="Tiến Lên — chọn bàn" onClose={onCancel}>
        <div className="space-y-3">
          <div>
            <div className="mb-1 text-sm font-semibold text-slate-300">Chế độ</div>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'quick', label: 'Chơi nhanh' },
                { value: 'practice', label: 'Luyện tập cùng HLV' },
              ]}
            />
          </div>
          <div>
            <div className="mb-1 text-sm font-semibold text-slate-300">Số người</div>
            <Segmented value={n} onChange={setN} options={[2, 3, 4].map((k) => ({ value: k as PlayerCount, label: `${k} người` }))} />
          </div>
          <div>
            <div className="mb-1 text-sm font-semibold text-slate-300">Cấp máy</div>
            <Segmented
              value={level}
              onChange={setLevel}
              cols={2}
              options={(['novice', 'medium', 'hard', 'expert'] as BotLevel[]).map((l) => ({ value: l, label: LEVEL_LABELS[l] }))}
            />
          </div>
          <div>
            <div className="mb-1 text-sm font-semibold text-slate-300">Kết thúc ván</div>
            <Segmented
              value={endMode}
              onChange={setEndMode}
              options={[
                { value: 'ranking', label: 'Xếp hạng' },
                { value: 'count', label: 'Đếm lá' },
              ]}
            />
          </div>
          <button type="button" className="btn-primary min-h-[52px] w-full rounded-xl text-xl font-extrabold" onClick={() => setStep('buyin')}>
            Tiếp tục
          </button>
        </div>
      </Dialog>
    );
  }

  const minimum = minBuyIn('tienlen', bet);
  return (
    <BuyInDialog
      balance={balance}
      minimum={minimum}
      initial={Math.max(minimum, Math.min(balance, bet * 100))}
      onCancel={() => setStep('options')}
      onConfirm={(amount) => onEnter({ mode, numPlayers: n, botLevel: level, endMode, bet }, amount)}
      extra={
        <div>
          <div className="mb-1 text-sm font-semibold text-slate-300">Mức cược B (vàng)</div>
          <Segmented
            value={bet}
            onChange={setBet}
            cols={4}
            options={WALLET_CONFIG.tienLen.bets.map((b) => ({ value: b, label: formatGold(b), disabled: minBuyIn('tienlen', b) > balance }))}
          />
          <p className="mt-1 text-xs text-slate-400">Tối thiểu mang vào = 20 × mức cược.</p>
        </div>
      }
    />
  );
}
