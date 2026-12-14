import { useEffect, useState } from 'react';
import { setBackGuard } from '../../store/appStore';
import { useTienLen } from '../../store/gameStore';
import { BuyInDialog } from '../../wallet/BuyInDialog';
import { ForfeitNotice } from '../../wallet/ForfeitNotice';
import { addGoldTienLen, leaveTienLen } from '../../wallet/sessionController';
import { useWallet } from '../../wallet/walletStore';
import { ConfirmDialog } from '../components/Dialog';
import { TienLenTable } from './TienLenTable';

/** Bàn Tiến Lên + các hộp thoại ví (Rời bàn, Thêm vàng). */
export function TienLenScreen() {
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [adding, setAdding] = useState(false);
  const balance = useWallet((w) => w.balance);

  const requestLeave = () => {
    if (useTienLen.getState().inProgress()) setConfirmLeave(true);
    else leaveTienLen();
  };

  // Nút Back của trình duyệt = bấm "Rời bàn" (có xác nhận khi ván đang chơi), không bao giờ bỏ vàng lại trên bàn.
  useEffect(() => {
    setBackGuard(() => {
      if (useTienLen.getState().inProgress()) setConfirmLeave(true);
      else leaveTienLen();
    });
    return () => setBackGuard(null);
  }, []);

  return (
    <>
      <TienLenTable onLeave={requestLeave} onAddGold={() => setAdding(true)} />
      {confirmLeave && (
        <ConfirmDialog
          title="Rời bàn khi đang chơi?"
          danger
          confirmLabel="Rời bàn"
          cancelLabel="Chơi tiếp"
          message={<ForfeitNotice />}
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
