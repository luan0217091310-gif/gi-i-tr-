import { useState } from 'react';
import { forfeitPenalty, toCoins } from '../../engine/scoring';
import { useTienLen } from '../../store/gameStore';
import { BuyInDialog } from '../../wallet/BuyInDialog';
import { addGoldTienLen, leaveTienLen } from '../../wallet/sessionController';
import { useWallet } from '../../wallet/walletStore';
import { ConfirmDialog } from '../components/Dialog';
import { formatGold } from '../format';
import { TienLenTable } from './TienLenTable';

/** Bàn Tiến Lên + các hộp thoại ví (Rời bàn, Thêm vàng). */
export function TienLenScreen() {
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [adding, setAdding] = useState(false);
  const balance = useWallet((w) => w.balance);
  const game = useTienLen((s) => s.game);
  const config = useTienLen((s) => s.config);

  const requestLeave = () => {
    if (useTienLen.getState().inProgress()) setConfirmLeave(true);
    else leaveTienLen();
  };

  const pen = game && game.phase === 'playing' ? forfeitPenalty(game, 0) : null;
  const penGold = pen && config ? toCoins(pen.amount, config.bet) : 0;

  return (
    <>
      <TienLenTable onLeave={requestLeave} onAddGold={() => setAdding(true)} />
      {confirmLeave && (
        <ConfirmDialog
          title="Rời bàn khi đang chơi?"
          danger
          confirmLabel="Rời bàn"
          cancelLabel="Chơi tiếp"
          message={
            pen ? (
              <>
                Ván đang chơi sẽ được tính như bạn về <b>Bét</b>: mất khoảng <b className="text-red-300">{formatGold(penGold)}</b> vàng
                <ul className="mt-2 list-disc pl-5 text-sm text-slate-300">
                  {pen.items.map((i) => (
                    <li key={i.label}>
                      {i.label}: {formatGold(toCoins(i.value, config?.bet ?? 0))}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              'Bạn đã về; các máy sẽ chơi nốt ván để tính tiền rồi bạn rời bàn.'
            )
          }
          onCancel={() => setConfirmLeave(false)}
          onConfirm={() => {
            setConfirmLeave(false);
            useTienLen.getState().forfeit();
            leaveTienLen();
          }}
        />
      )}
      {adding && (
        <BuyInDialog
          title="Thêm vàng vào bàn"
          balance={balance}
          minimum={1000}
          initial={Math.min(balance, 100_000)}
          confirmLabel="Thêm vàng"
          onCancel={() => setAdding(false)}
          onConfirm={(a) => {
            try {
              addGoldTienLen(a);
            } catch (e) {
              useTienLen.getState().showToast(e instanceof Error ? e.message : 'Không thêm được vàng');
            }
            setAdding(false);
          }}
        />
      )}
    </>
  );
}
