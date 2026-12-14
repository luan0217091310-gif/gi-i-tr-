import { useEffect, useState } from 'react';
import type { LedgerEntry } from '../../server/auth';
import { apiGetLedger } from '../api/client';
import { useAuth } from '../auth/authStore';
import { useApp } from '../store/appStore';
import { AppShell, PageTitle } from '../ui/kit/AppShell';
import { formatDuration, formatGold, shortGold, signedGold } from '../ui/format';
import { BalanceChart } from './BalanceChart';
import { GAME_NAMES } from './wallet.config';
import { formatDateTime, summarize } from './walletHistory';
import { totalGold } from './walletLogic';
import { useWallet } from './walletStore';

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="surface px-4 py-3">
      <div className="text-[13px] text-tro">{label}</div>
      <div className="mt-1 font-display text-[24px] font-bold tabular text-trung">{value}</div>
      {sub && <div className="text-[13px] text-tro">{sub}</div>}
    </div>
  );
}

export function WalletHistory() {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const w = useWallet();
  const all = summarize(w.history);
  const [ledger, setLedger] = useState<LedgerEntry[]>(auth.ledger);

  useEffect(() => {
    if (!auth.user) {
      setLedger([]);
      return;
    }
    void apiGetLedger().then((r) => {
      if (r.ok && r.data) setLedger(r.data.ledger);
    });
  }, [auth.user?.id, auth.user?.balance]);
  return (
    <AppShell active="me">
      <PageTitle
        title="Lịch sử đã chơi"
        lead="Các phiên đã chơi, số dư theo thời gian và mọi giao dịch vàng của tài khoản."
        actions={
          <button type="button" onClick={() => go('stats')} className="btn-secondary min-h-[44px] rounded-xl px-4 font-semibold">
            Thống kê lãi lỗ
          </button>
        }
      />
      <div className="space-y-8 pb-6">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile label="Số dư ví" value={shortGold(w.balance)} sub={`${formatGold(w.balance)} vàng`} />
          <Tile label="Ví + bàn" value={shortGold(totalGold(w))} />
          <Tile label="Lãi lỗ các phiên" value={`${all.profit >= 0 ? '+' : ''}${shortGold(all.profit)}`} sub={`${all.sessions} phiên, ${all.games} ván`} />
          <Tile label="Lần nhận vàng miễn phí" value={String(w.freeClaims)} />
        </div>
        <section>
          <h2 className="mb-3 font-display text-[22px] font-bold text-trung">Số dư theo thời gian (ví + bàn)</h2>
          <BalanceChart series={w.series} />
        </section>
        <section>
          <h2 className="mb-3 font-display text-[22px] font-bold text-trung">Các phiên chơi</h2>
          {w.history.length === 0 ? (
            <p className="surface p-5 text-tro">Chưa có phiên nào. Vào bàn riêng chơi vài ván, phiên đó sẽ hiện ở đây.</p>
          ) : (
            <div className="surface overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-then-3 text-left text-tro">
                  <tr>
                    <th className="px-3 py-2">Thời điểm</th>
                    <th className="px-3 py-2">Game</th>
                    <th className="px-3 py-2 text-right">Mang vào</th>
                    <th className="px-3 py-2 text-right">Mang ra</th>
                    <th className="px-3 py-2 text-right">Lãi lỗ</th>
                    <th className="px-3 py-2 text-right">Ván</th>
                    <th className="px-3 py-2 text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {w.history.map((h) => (
                    <tr key={h.id} className="border-t border-line/[0.06]">
                      <td className="px-3 py-2">{formatDateTime(h.endedAt)}</td>
                      <td className="px-3 py-2">{GAME_NAMES[h.game]}</td>
                      <td className="px-3 py-2 text-right">{formatGold(h.broughtIn)}</td>
                      <td className="px-3 py-2 text-right">{formatGold(h.broughtOut)}</td>
                      <td className={`px-3 py-2 text-right font-bold ${h.profit >= 0 ? 'text-ngoc-sang' : 'text-son-sang'}`}>{signedGold(h.profit)}</td>
                      <td className="px-3 py-2 text-right">{h.games}</td>
                      <td className="px-3 py-2 text-right">{formatDuration(h.endedAt - h.startedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {auth.user && (
          <section>
            <h2 className="mb-3 font-display text-[22px] font-bold text-trung">Sổ giao dịch tài khoản</h2>
            {ledger.length === 0 ? (
              <p className="text-sm text-tro">Chưa có giao dịch trên server.</p>
            ) : (
              <div className="surface overflow-x-auto">
                <table className="w-full min-w-[540px] text-[14px]">
                  <thead className="bg-then-3 text-left text-tro">
                    <tr>
                      <th className="px-3 py-2">Thời gian</th>
                      <th className="px-3 py-2">Loại / Mô tả</th>
                      <th className="px-3 py-2 text-right">Biến động</th>
                      <th className="px-3 py-2 text-right">Số dư sau</th>
                    </tr>
                  </thead>
                  <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ledger.slice(0, 40).map((tx) => (
                      <tr key={tx.id} className="border-t border-line/[0.06]">
                        <td className="px-3 py-2 text-tro">{formatDateTime(tx.createdAt)}</td>
                        <td className="px-3 py-2 text-trung">{tx.note}</td>
                        <td className={`px-3 py-2 text-right font-bold ${tx.amount >= 0 ? 'text-ngoc-sang' : 'text-son-sang'}`}>{signedGold(tx.amount)}</td>
                        <td className="px-3 py-2 text-right text-vang">{formatGold(tx.balanceAfter)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
