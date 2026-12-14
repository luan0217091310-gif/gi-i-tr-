import { useState } from 'react';
import { Dialog } from '../../ui/components/Dialog';
import { pct } from '../../ui/format';
import { BuyInDialog } from '../../wallet/BuyInDialog';
import { addGoldBaccarat, leaveBaccarat } from '../../wallet/sessionController';
import { useWallet } from '../../wallet/walletStore';
import { BET_LABELS, type BetType, payoutLabel } from '../engine/baccarat.config';
import { BET_GUIDES, edgeFor, loadCachedEdges } from '../explain/betInfo';
import { useBaccarat } from '../store';
import { BaccaratSettingsControls } from './BaccaratSettingsControls';
import { BaccaratSidebar } from './BaccaratSidebar';
import { BaccaratTable } from './BaccaratTable';
import { CoupDetailModal } from './CoupDetailModal';
import { RoadsFullModal } from './RoadsPanel';
import { RulesModal } from './RulesModal';

/** Màn hình bàn Baccarat + các hộp thoại ví, xem lại ván, chế độ học, cài đặt. */
export function BaccaratScreen() {
  const [adding, setAdding] = useState(false);
  const [rulesModal, setRulesModal] = useState<null | { tab: 'rules' | 'edge'; cell?: { b2: number; x: number | null } | null }>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showRoadsFull, setShowRoadsFull] = useState(false);
  const [showHistoryMobile, setShowHistoryMobile] = useState(false);
  const [betInfo, setBetInfo] = useState<BetType | null>(null);
  const balance = useWallet((w) => w.balance);
  const table = useBaccarat((s) => s.table);
  const ask = useBaccarat((s) => s.ask);
  const setAsk = useBaccarat((s) => s.setAsk);
  const viewing = useBaccarat((s) => s.viewing);
  const setViewing = useBaccarat((s) => s.setViewing);

  const cachedEdges = loadCachedEdges();

  return (
    <>
      <BaccaratTable
        onLeave={leaveBaccarat}
        onAddGold={() => setAdding(true)}
        onRules={() => setRulesModal({ tab: 'rules' })}
        onSettings={() => setShowSettings(true)}
        onBetInfo={(b) => setBetInfo(b)}
        onExpandRoads={() => setShowRoadsFull(true)}
      />

      {/* Nút xem cầu & lịch sử nổi cho màn hình rất hẹp (< 640px) */}
      {table && (
        <button
          type="button"
          onClick={() => setShowHistoryMobile(true)}
          className="btn-secondary fixed bottom-[17vh] right-2 z-30 min-h-[36px] rounded-full px-3 text-xs font-bold sm:hidden"
        >
          Cầu & Lịch sử ({table.results.length})
        </button>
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
          <div className="space-y-2.5 text-sm text-slate-200">
            <p>{BET_GUIDES[betInfo].condition}</p>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/30 p-2.5 text-xs">
              <div>
                <div className="text-slate-400">Tỉ lệ trả</div>
                <div className="text-base font-extrabold text-amber-300">{payoutLabel(betInfo, table.tableType)}</div>
              </div>
              <div>
                <div className="text-slate-400">Lợi thế nhà cái</div>
                <div className="text-base font-extrabold text-emerald-300">{pct(edgeFor(betInfo, table.tableType, cachedEdges), 2)}</div>
              </div>
            </div>
            <p className="rounded-xl bg-white/5 p-2.5 text-xs text-slate-300">{BET_GUIDES[betInfo].note}</p>
            <button
              type="button"
              onClick={() => {
                setBetInfo(null);
                setRulesModal({ tab: 'edge' });
              }}
              className="btn-secondary min-h-[40px] w-full rounded-xl text-xs font-bold"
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

      {showSettings && (
        <Dialog title="Cài đặt Baccarat" onClose={() => setShowSettings(false)}>
          <BaccaratSettingsControls />
        </Dialog>
      )}

      {showRoadsFull && table && (
        <RoadsFullModal results={table.results} ask={ask} onAsk={setAsk} onClose={() => setShowRoadsFull(false)} />
      )}

      {showHistoryMobile && table && (
        <Dialog title="Bảng cầu, Thống kê & Lịch sử" onClose={() => setShowHistoryMobile(false)}>
          <div className="h-[65vh]">
            <BaccaratSidebar
              table={table}
              ask={ask}
              onAsk={setAsk}
              onExpandRoads={() => {
                setShowHistoryMobile(false);
                setShowRoadsFull(true);
              }}
              onSelectCoup={(r) => {
                setShowHistoryMobile(false);
                setViewing(r);
              }}
            />
          </div>
        </Dialog>
      )}
    </>
  );
}
