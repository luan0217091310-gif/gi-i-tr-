import { useEffect, useMemo, useState } from 'react';
import type { LedgerEntry } from '../../../server/auth';
import { LEVEL_LABELS } from '../../ai/types';
import { apiGetLedger } from '../../api/client';
import { useAuth } from '../../auth/authStore';
import { useApp } from '../../store/appStore';
import { useStats } from '../../store/statsStore';
import { GAME_NAMES, type GameId } from '../../wallet/wallet.config';
import { summarize } from '../../wallet/walletHistory';
import { useWallet } from '../../wallet/walletStore';
import { pct } from '../format';
import { AppShell, Gold, PageTitle } from '../kit/AppShell';
import { Icon } from '../kit/Icon';

/** Lãi lỗ ở bàn chung trên server (Baccarat, Tài Xỉu): tiền trả về trừ tiền cược, lọc theo mã bàn ở đầu mã ván. */
function liveProfit(ledger: LedgerEntry[], prefix: 'bac-' | 'tx-') {
  const rows = ledger.filter((l) => (l.kind === 'live_bet' || l.kind === 'live_payout') && l.refId.startsWith(prefix));
  const bets = rows.filter((l) => l.kind === 'live_bet');
  const rounds = new Set(bets.map((l) => l.refId)).size;
  const staked = -bets.reduce((s, l) => s + l.amount, 0);
  const returned = rows.filter((l) => l.kind === 'live_payout').reduce((s, l) => s + l.amount, 0);
  return { rounds, staked, profit: returned - staked };
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-then px-4 py-3">
      <dt className="text-[13px] text-tro">{label}</dt>
      <dd className="mt-1 font-display text-[22px] font-bold tabular text-trung">{children}</dd>
    </div>
  );
}

/** Thống kê lãi lỗ theo từng trò, kỹ năng Tiến Lên và các ván gần nhất. */
export function StatsScreen() {
  const go = useApp((s) => s.go);
  const user = useAuth((a) => a.user);
  const history = useWallet((w) => w.history);
  const { stats, records } = useStats();
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);

  useEffect(() => {
    if (!user) {
      setLedger([]);
      return;
    }
    void apiGetLedger().then((r) => {
      if (r.ok && r.data) setLedger(r.data.ledger);
    });
  }, [user?.id, user?.balance]);

  const games = (['tienlen', 'baccarat', 'taixiu'] as GameId[]).map((g) => ({ g, s: summarize(history, g) }));
  const live = useMemo(() => ({ bac: liveProfit(ledger, 'bac-'), tx: liveProfit(ledger, 'tx-') }), [ledger]);
  const total = games.reduce((s, x) => s + x.s.profit, 0) + live.bac.profit + live.tx.profit;

  const winRate = stats.games ? stats.wins / stats.games : 0;
  const avgAccuracy = stats.accuracyGames ? Math.round(stats.accuracySum / stats.accuracyGames) : null;
  const mistakes = Object.entries(stats.mistakeCounts).sort((a, b) => b[1] - a[1]);

  return (
    <AppShell active="me">
      <PageTitle
        title="Thống kê lãi lỗ"
        lead="Tính trên vàng ảo. Phiên ở bàn riêng lưu trên máy này; ván ở bàn chung lấy từ sổ giao dịch của tài khoản."
        actions={
          <button type="button" onClick={() => go('wallet')} className="btn-secondary min-h-[44px] rounded-xl px-4 font-semibold">
            <Icon name="history" size={18} />
            Lịch sử đã chơi
          </button>
        }
      />

      <section className="surface mb-6 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6" aria-label="Tổng lãi lỗ">
        <div>
          <p className="text-[15px] text-tro">Tổng lãi lỗ mọi trò</p>
          <div className="mt-1">
            <Gold value={total} size="xl" signed />
          </div>
        </div>
        <p className="max-w-sm text-[14px] leading-relaxed text-tro">
          Số âm là chuyện bình thường: cửa cược nào cũng có lợi thế nhà cái. Chơi cho vui, đặt trước hạn mức và dừng khi chạm.
        </p>
      </section>

      <section aria-labelledby="pl-h" className="mb-8">
        <h2 id="pl-h" className="mb-3 font-display text-[24px] font-bold text-trung">
          Theo từng trò
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {games.map(({ g, s }) => (
            <article key={g} className="surface p-5">
              <h3 className="font-display text-[20px] font-bold text-trung">{GAME_NAMES[g]}</h3>
              <p className="mb-3 text-[13px] text-tro">Bàn riêng, tính theo phiên mang vàng vào</p>
              <dl className="grid grid-cols-2 gap-2">
                <Stat label="Lãi lỗ">
                  <Gold value={s.profit} signed />
                </Stat>
                <Stat label="Số ván">{s.games}</Stat>
                <Stat label="Phiên tốt nhất">
                  <Gold value={s.best} signed size="sm" />
                </Stat>
                <Stat label="Phiên kém nhất">
                  <Gold value={s.worst} signed size="sm" />
                </Stat>
              </dl>
            </article>
          ))}
        </div>
        {user && (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {(
              [
                ['Baccarat bàn chung', live.bac],
                ['Tài Xỉu bàn chung', live.tx],
              ] as const
            ).map(([name, v]) => (
              <article key={name} className="surface p-5">
                <h3 className="mb-3 font-display text-[20px] font-bold text-trung">{name}</h3>
                <dl className="grid grid-cols-3 gap-2">
                  <Stat label="Lãi lỗ">
                    <Gold value={v.profit} signed />
                  </Stat>
                  <Stat label="Số ván đã đặt">{v.rounds}</Stat>
                  <Stat label="Tổng tiền cược">
                    <Gold value={v.staked} size="sm" />
                  </Stat>
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="skill-h" className="surface mb-8 p-5 sm:p-6">
        <h2 id="skill-h" className="mb-4 font-display text-[24px] font-bold text-trung">
          Tiến Lên của bạn
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Số ván">{stats.games}</Stat>
          <Stat label="Tỉ lệ về Nhất">{stats.games ? pct(winRate, 1) : 'Chưa có'}</Stat>
          <Stat label="Chuỗi thắng (kỷ lục)">
            {stats.currentStreak} <span className="text-[15px] font-normal text-tro">({stats.bestStreak})</span>
          </Stat>
          <Stat label="Độ chính xác">{avgAccuracy !== null ? `${avgAccuracy}%` : 'Chưa có'}</Stat>
        </dl>
        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-[15px] sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex justify-between gap-2">
            <dt className="text-tro">Nhất, Nhì, Ba, Bét</dt>
            <dd className="tabular text-trung">{stats.places.join(', ')}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-tro">Chặt được</dt>
            <dd className="tabular text-trung">{stats.totalChops}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-tro">Tới trắng</dt>
            <dd className="tabular text-trung">{stats.totalInstantWins}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-tro">Bị cóng</dt>
            <dd className="tabular text-trung">{stats.totalCong}</dd>
          </div>
        </dl>
        {mistakes.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-2 text-[14px] font-semibold text-tro">Lỗi hay gặp</h3>
            <ul className="flex flex-wrap gap-2">
              {mistakes.slice(0, 5).map(([tag, count]) => (
                <li key={tag} className="rounded-full bg-son/20 px-3 py-1 text-[14px] text-[#ffd2c6]">
                  {tag} ({count})
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="recent-h" className="mb-8">
        <h2 id="recent-h" className="mb-3 font-display text-[24px] font-bold text-trung">
          20 ván Tiến Lên gần nhất
        </h2>
        {records.length === 0 ? (
          <p className="surface p-5 text-tro">Chơi xong một ván Tiến Lên với máy, ván đó sẽ hiện ở đây để xem lại từng nước.</p>
        ) : (
          <ul className="surface divide-y divide-line/[0.07]">
            {records.map((r) => {
              const place = r.result.ranking.indexOf(0);
              const placeLabel = ['Nhất', 'Nhì', 'Ba', 'Bét'][place] ?? `Hạng ${place + 1}`;
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold ${place === 0 ? 'bg-ngoc/25 text-ngoc-sang' : 'bg-then-3 text-trung'}`}>{placeLabel}</span>
                    <span className="font-semibold text-trung">Máy {LEVEL_LABELS[r.botLevel]}</span>
                    <span className="text-[14px] text-tro">{new Date(r.time).toLocaleString('vi-VN')}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {r.accuracy !== null && <span className="text-[14px] text-tro">{r.accuracy}% chính xác</span>}
                    <button type="button" onClick={() => go('review', r.id)} className="btn-secondary min-h-[44px] rounded-xl px-4 font-semibold">
                      Xem lại
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

    </AppShell>
  );
}
