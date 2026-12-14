import { useState } from 'react';
import type { TableType } from '../baccarat/engine/baccarat.config';
import { BACCARAT_CONFIG } from '../baccarat/engine/baccarat.config';
import { Segmented } from '../ui/components/Dialog';
import { BuyInDialog } from '../wallet/BuyInDialog';
import { minBuyIn } from '../wallet/walletLogic';
import { useWallet } from '../wallet/walletStore';

/** Chọn loại bàn Baccarat (Có/Không hoa hồng) và số vàng mang vào bàn. */
export function BaccaratSetup({
  onCancel,
  onEnter,
}: {
  onCancel: () => void;
  onEnter: (tableType: TableType, amount: number) => void;
}) {
  const balance = useWallet((w) => w.balance);
  const [tableType, setTableType] = useState<TableType>('commission');
  const minimum = minBuyIn('baccarat', BACCARAT_CONFIG.limits.mainMin);

  return (
    <BuyInDialog
      title="Baccarat — mang vàng vào bàn"
      balance={balance}
      minimum={minimum}
      initial={Math.max(minimum, Math.min(balance, 200_000))}
      onCancel={onCancel}
      onConfirm={(amount) => onEnter(tableType, amount)}
      extra={
        <div>
          <div className="mb-1 text-sm font-semibold text-slate-300">Loại bàn</div>
          <Segmented
            value={tableType}
            onChange={setTableType}
            options={[
              { value: 'commission', label: 'Có hoa hồng' },
              { value: 'noCommission', label: 'Không hoa hồng' },
            ]}
          />
          <p className="mt-1.5 text-xs text-slate-300">
            {tableType === 'commission'
              ? 'Cửa Cái thắng trả 0,95:1 (trừ 5% hoa hồng). Cửa Con 1:1, Hòa 8:1.'
              : 'Cửa Cái thắng trả 1:1; riêng Cái thắng đúng 6 điểm trả 0,5:1.'}
          </p>
        </div>
      }
    />
  );
}
