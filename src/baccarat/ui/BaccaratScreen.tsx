import { useEffect, useState } from 'react';
import { setBackGuard } from '../../store/appStore';
import { Dialog } from '../../ui/components/Dialog';
import { pct } from '../../ui/format';
import { BuyInDialog } from '../../wallet/BuyInDialog';
import { addGoldBaccarat, leaveBaccarat } from '../../wallet/sessionController';
import { useWallet } from '../../wallet/walletStore';
import { BET_LABELS, type BetType, payoutLabel } from '../engine/baccarat.config';
import { BET_GUIDES, edgeFor, loadCachedEdges } from '../explain/betInfo';
import { useBaccarat } from '../store';
import { BaccaratTable } from './BaccaratTable';
import { CoupDetailModal } from './CoupDetailModal';
import { RoadsFullModal } from './RoadsPanel';
import { RulesModal } from './RulesModal';

/** Màn hình bàn Baccarat + các hộp thoại ví, xem lại ván, chế độ học, cài đặt. */
export function BaccaratScreen() {
  const [adding, setAdding] = useState(false);
  const [rulesModal, setRulesModal] = useState<null | { tab: 'rules' | 'edge'; cell?: { b2: number; x: number | null } | null }>(null);
  const [showRoadsFull, setShowRoadsFull] = useState(false);
  const [betInfo, setBetInfo] = useState<BetType | null>(null);
  const balance = useWallet((w) => w.balance);
  const table = useBaccarat((s) => s.table);
  const ask = useBaccarat((s) => s.ask);
  const setAsk = useBaccarat((s) => s.setAsk);
  const viewing = useBaccarat((s) => s.viewing);
  const setViewing = useBaccarat((s) => s.setViewing);

  const cachedEdges = loadCachedEdges();

  // Nút Back của trình duyệt = bấm "Rời bàn": trả vàng trên bàn về ví và hiện tổng kết.
  useEffect(() => {
    setBackGuard(() => leaveBaccarat());
    return () => setBackGuard(null);
  }, []);

  return (
    <>
      <BaccaratTable
        onLeave={leaveBaccarat}
        onAddGold={() => setAdding(true)}
        onRules={() => setRulesModal({ tab: 'rules' })}
        onBetInfo={(b) => setBetInfo(b)}
        onExpandRoads={() => setShowRoadsFull(true)}
      />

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
              addGoldBaccarat(a);
            } catch (e) {
              useBaccarat.getState().showToast(e instanceof Error ? e.message : 'Không thêm được vàng');
            }
            setAdding(false);
          }}
        />
      )}

      {viewing && (
        <CoupDetailModal
          record={viewing}
          onClose={() => setViewing(null)}
          onOpenRuleMatrix={(cell) => {
            setViewing(null);
            setRulesModal({ tab: 'rules', cell });
          }}
        />
      )}

      {betInfo && table && (
        <Dialog title={`Cửa ${BET_LABELS[betInfo]}`} onClose={() => setBetInfo(null)}>
          <div className="space-y-3 text-[15px] text-trung">
            <p>{BET_GUIDES[betInfo].condition}</p>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-line/10 bg-then p-3 text-[13px]">
              <div>
                <div className="text-tro">Tỉ lệ trả</div>
                <div className="font-display text-[20px] font-bold text-vang">{payoutLabel(betInfo, table.tableType)}</div>
              </div>
              <div>
                <div className="text-tro">Lợi thế nhà cái</div>
                <div className="font-display text-[20px] font-bold text-ngoc-sang">{pct(edgeFor(betInfo, table.tableType, cachedEdges), 2)}</div>
              </div>
            </div>
            <p className="rounded-xl border border-line/10 bg-then-2 p-3 text-[13px] leading-relaxed text-tro">{BET_GUIDES[betInfo].note}</p>
            <button
              type="button"
              onClick={() => {
                setBetInfo(null);
                setRulesModal({ tab: 'edge' });
              }}
              className="btn-secondary min-h-[44px] w-full rounded-xl text-[14px] font-semibold"
            >
              So sánh lợi thế nhà cái của cả 12 cửa →
            </button>
          </div>
        </Dialog>
      )}

      {rulesModal && table && (
        <RulesModal
          tableType={table.tableType}
          initialTab={rulesModal.tab}
          highlightCell={rulesModal.cell}
          onClose={() => setRulesModal(null)}
        />
      )}

      {showRoadsFull && table && (
        <RoadsFullModal results={table.results} ask={ask} onAsk={setAsk} onClose={() => setShowRoadsFull(false)} />
      )}
    </>
  );
}
