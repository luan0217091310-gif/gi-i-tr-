import { useEffect, useState } from 'react';
import { type RewardsPayload, apiClaimReward, apiGetRewards } from '../../api/client';
import { playSfx } from '../../audio/sound';
import { useAuth } from '../../auth/authStore';
import { formatGold, shortGold } from '../format';
import { AppShell, Gold, PageTitle } from '../kit/AppShell';
import { Icon } from '../kit/Icon';

/**
 * Hộp quà sơn mài (SVG nguyên bản): thân đỏ son, dải ruy băng vàng, nơ trên nắp.
 * `wiggle`: rung nhẹ theo nhịp để mời mở (tắt khi giảm chuyển động); `open`: nắp bật hé.
 */
export function GiftBox({ size = 140, wiggle, open }: { size?: number; wiggle?: boolean; open?: boolean }) {
  return (
    <svg viewBox="0 0 160 160" width={size} height={size} className={wiggle ? 'hop-qua-rung' : ''} aria-hidden="true">
      <ellipse cx="80" cy="146" rx="52" ry="8" fill="#000" opacity="0.35" />
      {/* thân hộp */}
      <rect x="30" y="72" width="100" height="70" rx="8" fill="#9e2e1a" />
      <rect x="30" y="72" width="100" height="70" rx="8" fill="url(#qua-than)" />
      <rect x="72" y="72" width="16" height="70" fill="#d8a648" />
      <rect x="72" y="72" width="16" height="70" fill="url(#qua-bong)" opacity="0.5" />
      {/* nắp */}
      <g style={{ transform: open ? 'translate(-6px,-16px) rotate(-12deg)' : undefined, transformOrigin: '30px 70px', transition: 'transform 420ms var(--ease-lo-xo)' }}>
        <rect x="24" y="56" width="112" height="22" rx="6" fill="#b5351e" />
        <rect x="24" y="56" width="112" height="9" rx="5" fill="#e2553a" opacity="0.55" />
        <rect x="71" y="56" width="18" height="22" fill="#e0b257" />
        {/* nơ */}
        <path d="M80 56 C62 30 40 36 50 50 C55 57 68 57 80 56 Z" fill="#e0b257" />
        <path d="M80 56 C98 30 120 36 110 50 C105 57 92 57 80 56 Z" fill="#d8a648" />
        <circle cx="80" cy="55" r="7" fill="#f2c96b" />
      </g>
      {/* lấp lánh */}
      <path d="M128 30 l3 7 7 3 -7 3 -3 7 -3-7 -7-3 7-3z" fill="#f7d98e" className="hop-qua-lap" />
      <path d="M26 40 l2 4.5 4.5 2 -4.5 2 -2 4.5 -2-4.5 -4.5-2 4.5-2z" fill="#f7d98e" className="hop-qua-lap" style={{ animationDelay: '0.6s' }} />
      <defs>
        <linearGradient id="qua-than" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id="qua-bong" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function DailyRewardsScreen() {
  const auth = useAuth();
  const [data, setData] = useState<RewardsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const load = async () => {
    const r = await apiGetRewards();
    setData(r.ok && r.data ? r.data : null);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, [auth.user?.id]);

  const claim = async (kind: 'checkin' | 'luckyBox' | 'mission' | 'refill', missionId?: string) => {
    if (!auth.user) {
      auth.openAuth('login');
      return;
    }
    const key = missionId ?? kind;
    setBusyKey(key);
    setBanner(null);
    try {
      const r = await apiClaimReward(kind, missionId);
      if (!r.ok || !r.data) {
        setBanner({ ok: false, text: r.error ?? 'Chưa nhận được quà. Thử lại sau ít phút.' });
        return;
      }
      playSfx('win');
      auth.applyUserSnapshot(r.data.user);
      setBanner({ ok: true, text: r.data.message });
      await load();
    } finally {
      setBusyKey(null);
    }
  };

  const used = data ? Math.min(100, Math.round((data.dailyGrantUsed / Math.max(1, data.dailyGrantCap)) * 100)) : 0;
  const capped = !!data && data.dailyGrantRemaining <= 0;

  return (
    <AppShell active="rewards">
      <PageTitle title="Quà mỗi ngày" lead="Điểm danh, mở hộp quà, làm nhiệm vụ để nhận thêm vàng ảo. Ngày tính theo giờ Việt Nam; mỗi món chỉ nhận một lần." />

      {!auth.user ? (
        <section className="surface flex flex-col items-center gap-6 px-6 py-10 text-center sm:flex-row sm:text-left">
          <GiftBox size={168} wiggle />
          <div className="max-w-md">
            <h2 className="font-display text-[28px] font-bold leading-tight text-trung">Hộp quà hôm nay đang chờ bạn</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-tro">
              Đăng nhập để điểm danh 7 ngày, mở hộp quà may mắn và nhận thưởng nhiệm vụ. Quà là vàng ảo để chơi tiếp, không đổi ra tiền.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
              <button type="button" onClick={() => auth.openAuth('login')} className="btn-primary min-h-[48px] rounded-xl px-6 font-bold">
                Đăng nhập để mở quà
              </button>
              <button type="button" onClick={() => auth.openAuth('register')} className="btn-secondary min-h-[48px] rounded-xl px-5 font-semibold">
                Tạo tài khoản
              </button>
            </div>
          </div>
        </section>
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Đang tải quà">
          {[0, 1, 2].map((i) => (
            <div key={i} className="surface h-40 animate-pulse opacity-60" />
          ))}
        </div>
      ) : !data ? (
        <section className="surface flex flex-col items-center px-6 py-10 text-center">
          <GiftBox size={120} />
          <p className="mt-4 max-w-md text-[15px] text-tro">Chưa tải được danh sách quà. Kiểm tra kết nối rồi thử lại.</p>
          <button type="button" onClick={() => void load()} className="btn-secondary mt-4 min-h-[46px] rounded-xl px-5 font-semibold">
            Tải lại
          </button>
        </section>
      ) : (
        <div className="space-y-5">
          {banner && (
            <p
              role={banner.ok ? 'status' : 'alert'}
              className={`rounded-xl border px-4 py-3 text-[15px] font-medium ${banner.ok ? 'border-ngoc/50 bg-ngoc/15 text-trung' : 'border-son-sang/50 bg-son/15 text-trung'}`}
            >
              {banner.text}
            </p>
          )}

          <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
            {/* Hộp quà may mắn */}
            <section className="tray khay-van flex flex-col items-center gap-5 p-6 text-center sm:flex-row sm:text-left" aria-labelledby="q-hop">
              <GiftBox size={150} wiggle={!data.luckyBoxClaimed && !capped} open={data.luckyBoxClaimed} />
              <div className="min-w-0">
                <h2 id="q-hop" className="font-display text-[28px] font-bold leading-tight text-trung">
                  Hộp quà may mắn
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-trung/80">Mở một lần mỗi ngày, nhận ngẫu nhiên từ 200.000 tới 1.000.000 vàng ảo.</p>
                <button
                  type="button"
                  disabled={data.luckyBoxClaimed || busyKey === 'luckyBox' || capped}
                  onClick={() => void claim('luckyBox')}
                  className="btn-primary mt-5 min-h-[50px] w-full rounded-xl px-6 text-[16px] font-bold sm:w-auto"
                >
                  {data.luckyBoxClaimed ? 'Đã mở hôm nay' : busyKey === 'luckyBox' ? 'Đang mở…' : 'Mở hộp quà'}
                </button>
              </div>
            </section>

            {/* Điểm danh */}
            <section className="surface p-5 sm:p-6" aria-labelledby="q-diem-danh">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id="q-diem-danh" className="font-display text-[24px] font-bold text-trung">
                    Điểm danh 7 ngày
                  </h2>
                  <p className="text-[14px] text-tro">Đang giữ chuỗi {data.checkinStreak} ngày liền.</p>
                </div>
                <button
                  type="button"
                  disabled={data.checkedInToday || busyKey === 'checkin' || capped}
                  onClick={() => void claim('checkin')}
                  className="btn-primary min-h-[46px] rounded-xl px-5 font-bold"
                >
                  {data.checkedInToday ? 'Đã điểm danh' : busyKey === 'checkin' ? 'Đang nhận…' : 'Điểm danh'}
                </button>
              </div>
              <ol className="grid grid-cols-7 gap-1.5">
                {data.checkinRewards.map((amt, i) => {
                  const done = i < data.checkinStreak;
                  const today = i === data.checkinStreak && !data.checkedInToday;
                  return (
                    <li
                      key={i}
                      className={`rounded-xl px-1 py-2 text-center ${done ? 'bg-vang/20 text-trung' : today ? 'bg-then-3 text-trung shadow-[inset_0_0_0_1.5px_rgba(216,166,72,0.6)]' : 'bg-then text-tro'}`}
                    >
                      <span className="block text-[11px]">Ngày {i + 1}</span>
                      <span className="mt-0.5 block font-display text-[15px] font-bold tabular text-vang">{shortGold(amt)}</span>
                      {done && <Icon name="check" size={14} className="mx-auto mt-0.5 text-vang" />}
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>

          {/* Nhiệm vụ */}
          <section className="surface p-5 sm:p-6" aria-labelledby="q-nhiem-vu">
            <h2 id="q-nhiem-vu" className="mb-3 font-display text-[24px] font-bold text-trung">
              Nhiệm vụ hôm nay
            </h2>
            <ul className="grid gap-2 md:grid-cols-2">
              {data.missions.map((m) => {
                const ready = m.progress >= m.target && !m.claimed;
                const p = Math.min(100, Math.round((Math.min(m.progress, m.target) / Math.max(1, m.target)) * 100));
                return (
                  <li key={m.id} className="flex items-center gap-3 rounded-xl bg-then px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-trung">{m.title}</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-then-4">
                          <span className="block h-full rounded-full bg-vang" style={{ width: `${p}%` }} />
                        </span>
                        <span className="text-[13px] tabular text-tro">
                          {Math.min(m.progress, m.target)}/{m.target}
                        </span>
                      </div>
                    </div>
                    <span className="hidden text-[14px] sm:inline">
                      <Gold value={m.reward} size="sm" />
                    </span>
                    <button
                      type="button"
                      disabled={!ready || busyKey === m.id || capped}
                      onClick={() => void claim('mission', m.id)}
                      className={`${ready ? 'btn-primary' : 'btn-secondary'} min-h-[44px] shrink-0 rounded-xl px-4 font-semibold`}
                    >
                      {m.claimed ? 'Đã nhận' : ready ? `Nhận ${shortGold(m.reward)}` : 'Chưa xong'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Hạn mức */}
          <section className="surface p-5 sm:p-6" aria-labelledby="q-han-muc">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="q-han-muc" className="font-display text-[22px] font-bold text-trung">
                  Hạn mức quà hôm nay
                </h2>
                <p className="text-[14px] text-tro">
                  Đã nhận {formatGold(data.dailyGrantUsed)} trên {formatGold(data.dailyGrantCap)} vàng. Gồm điểm danh, hộp quà, nhiệm vụ và hỗ trợ khi hết vàng.
                </p>
              </div>
              <button
                type="button"
                disabled={busyKey === 'refill' || capped}
                onClick={() => void claim('refill')}
                className="btn-secondary min-h-[46px] rounded-xl px-4 font-semibold"
              >
                {busyKey === 'refill' ? 'Đang nhận…' : 'Nhận hỗ trợ 1.000.000 vàng'}
              </button>
            </div>
            <div
              className="mt-4 h-2.5 overflow-hidden rounded-full bg-then-4"
              role="progressbar"
              aria-valuenow={used}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Đã dùng hạn mức quà hôm nay"
            >
              <div className="h-full rounded-full bg-vang transition-[width] duration-[var(--dur-cham)]" style={{ width: `${used}%` }} />
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
