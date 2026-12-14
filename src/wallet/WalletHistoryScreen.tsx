import { useEffect, useState } from 'react';
import type { LedgerEntry } from '../../server/auth';
import { apiGetLedger } from '../api/client';
import { useAuth } from '../auth/authStore';
import { useApp } from '../store/appStore';
import { DISCLAIMER } from '../ui/components/Dialog';
import { formatDuration, formatGold, shortGold, signedGold } from '../ui/format';
import { BalanceChart } from './BalanceChart';
import { GAME_NAMES } from './wallet.config';
import { formatDateTime, summarize } from './walletHistory';
import { totalGold } from './walletLogic';
import { useWallet } from './walletStore';

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-black/30 p-3 ring-1 ring-white/10">
      <div className="text-xs text-slate-300">{label}</div>
      <div className="text-2xl font-semibold text-white">{value}</div>
      {sub && <div className="text-xs text-slate-400">{sub}</div>}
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
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#12402d_0%,#071a12_70%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-amber-300/20 bg-black/40 px-3 py-2 backdrop-blur">
        <button type="button" className="btn-secondary min-h-[44px] rounded-full px-4 font-bold" onClick={() => go('lobby')}>
          ← Sảnh
        </button>
        <h1 className="text-xl font-extrabold text-amber-300">Lịch sử ví</h1>
      </header>
      <main className="mx-auto max-w-4xl space-y-4 px-3 py-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile label="Số dư ví" value={shortGold(w.balance)} sub={`${formatGold(w.balance)} vàng`} />
          <Tile label="Ví + bàn" value={shortGold(totalGold(w))} />
          <Tile label="Lãi/lỗ các phiên" value={`${all.profit >= 0 ? '+' : ''}${shortGold(all.profit)}`} sub={`${all.sessions} phiên · ${all.games} ván`} />
          <Tile label="Lần nhận vàng miễn phí" value={String(w.freeClaims)} />
        </div>
        <section>
          <h2 className="mb-2 font-bold text-amber-100">Số dư theo thời gian (ví + bàn)</h2>
          <BalanceChart series={w.series} />
        </section>
        <section>
          <h2 className="mb-2 font-bold text-amber-100">Các phiên chơi</h2>
          {w.history.length === 0 ? (
            <p className="text-slate-300">Chưa có phiên nào.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl ring-1 ring-white/10">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-black/40 text-left text-slate-300">
                  <tr>
                    <th className="px-3 py-2">Thời điểm</th>
                    <th className="px-3 py-2">Game</th>
                    <th className="px-3 py-2 text-right">Mang vào</th>
                    <th className="px-3 py-2 text-right">Mang ra</th>
                    <th className="px-3 py-2 text-right">Lãi/lỗ</th>
                    <th className="px-3 py-2 text-right">Ván</th>
                    <th className="px-3 py-2 text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {w.history.map((h) => (
                    <tr key={h.id} className="border-t border-white/5">
                      <td className="px-3 py-2">{formatDateTime(h.endedAt)}</td>
                      <td className="px-3 py-2">{GAME_NAMES[h.game]}</td>
                      <td className="px-3 py-2 text-right">{formatGold(h.broughtIn)}</td>
                      <td className="px-3 py-2 text-right">{formatGold(h.broughtOut)}</td>
                      <td className={`px-3 py-2 text-right font-bold ${h.profit >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{signedGold(h.profit)}</td>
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
            <h2 className="mb-2 font-bold text-amber-100">Sổ giao dịch tài khoản (Xác thực Server)</h2>
            {ledger.length === 0 ? (
              <p className="text-sm text-slate-300">Chưa có giao dịch trên server.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl ring-1 ring-white/10">
                <table className="w-full min-w-[540px] text-xs">
                  <thead className="bg-black/40 text-left text-slate-300">
                    <tr>
                      <th className="px-3 py-2">Thời gian</th>
                      <th className="px-3 py-2">Loại / Mô tả</th>
                      <th className="px-3 py-2 text-right">Biến động</th>
                      <th className="px-3 py-2 text-right">Số dư sau</th>
                    </tr>
                  </thead>
                  <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ledger.slice(0, 40).map((tx) => (
                      <tr key={tx.id} className="border-t border-white/5">
                        <td className="px-3 py-2 text-slate-300">{formatDateTime(tx.createdAt)}</td>
                        <td className="px-3 py-2 text-white">{tx.note}</td>
                        <td className={`px-3 py-2 text-right font-bold ${tx.amount >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{signedGold(tx.amount)}</td>
                        <td className="px-3 py-2 text-right text-amber-200">{formatGold(tx.balanceAfter)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
        <footer className="pb-4 text-center text-sm text-white/60">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}
