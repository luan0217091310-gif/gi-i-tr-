import { useEffect, useState } from 'react';
import { type RewardsPayload, apiClaimReward, apiGetRewards } from '../../api/client';
import { playSfx } from '../../audio/sound';
import { useAuth } from '../../auth/authStore';
import { useApp } from '../../store/appStore';
import { DISCLAIMER } from '../components/Dialog';
import { formatGold } from '../format';

export function DailyRewardsScreen() {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const [data, setData] = useState<RewardsPayload | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const load = async () => {
    const r = await apiGetRewards();
    if (r.ok && r.data) setData(r.data);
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
        setBanner({ ok: false, text: r.error ?? 'Chưa nhận được ưu đãi.' });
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

  const pct = data ? Math.min(100, Math.round((data.dailyGrantUsed / Math.max(1, data.dailyGrantCap)) * 100)) : 0;

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#1a4a33_0%,#071510_75%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-amber-300/20 bg-black/45 px-4 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go('lobby')} className="btn-secondary min-h-[40px] rounded-full px-4 text-sm font-bold">
            ← Sảnh
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-amber-300">Ưu đãi mỗi ngày (Trần 5.000.000 điểm/ngày)</h1>
            <p className="text-xs text-slate-300">Tính ngày theo giờ Việt Nam (Asia/Ho_Chi_Minh) · Xác thực chống nhận trùng tại Server</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-5">
        {!auth.user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/45 bg-amber-500/15 p-4">
            <span className="text-sm font-semibold text-amber-100">Đăng nhập tài khoản để nhận điểm danh, mở hộp quà và tích luỹ nhiệm vụ mỗi ngày!</span>
            <button type="button" onClick={() => auth.openAuth('login')} className="btn-primary min-h-[40px] rounded-xl px-4 text-xs font-extrabold">
              Đăng nhập ngay
            </button>
          </div>
        )}

        {banner && (
          <div className={`rounded-2xl border px-4 py-3 text-sm font-bold ${banner.ok ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-200' : 'border-red-400/50 bg-red-950/60 text-red-200'}`}>
            {banner.text}
          </div>
        )}

        {/* Thanh hạn mức 5.000.000 / ngày */}
        {data && (
          <section className="rounded-3xl border border-amber-300/35 bg-black/40 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
              <span className="text-amber-200">Hạn mức cấp điểm miễn phí hôm nay ({data.date})</span>
              <span className="text-emerald-300">
                Đã nhận {formatGold(data.dailyGrantUsed)} / {formatGold(data.dailyGrantCap)} · Còn lại {formatGold(data.dailyGrantRemaining)}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-300">
              <span>Bao gồm Điểm danh + Hộp quà + Nhiệm vụ + Hỗ trợ khi hết vàng.</span>
              <button
                type="button"
                disabled={!auth.user || busyKey === 'refill' || data.dailyGrantRemaining <= 0}
                onClick={() => void claim('refill')}
                className="btn-secondary min-h-[36px] rounded-xl px-3.5 text-xs font-bold disabled:opacity-45"
              >
                {busyKey === 'refill' ? 'Đang cấp…' : 'Nhận hỗ trợ (+1.000.000 vàng ảo)'}
              </button>
            </div>
          </section>
        )}

        {/* Điểm danh 7 ngày */}
        {data && (
          <section className="rounded-3xl border border-white/15 bg-black/35 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-amber-300">Điểm danh 7 ngày liên tiếp</h2>
                <p className="text-xs text-slate-300">Chuỗi hiện tại: <b>{data.checkinStreak} ngày</b></p>
              </div>
              <button
                type="button"
                disabled={data.checkedInToday || busyKey === 'checkin' || data.dailyGrantRemaining <= 0}
                onClick={() => void claim('checkin')}
                className="btn-primary min-h-[42px] rounded-xl px-5 text-sm font-extrabold disabled:opacity-45"
              >
                {data.checkedInToday ? '✓ Đã điểm danh hôm nay' : busyKey === 'checkin' ? 'Đang nhận…' : 'Điểm danh nhận quà'}
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {data.checkinRewards.map((amt, i) => {
                const done = i < data.checkinStreak;
                return (
                  <div
                    key={i}
                    className={`rounded-xl border p-2 text-center text-xs ${
                      done ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200' : 'border-white/15 bg-white/5 text-slate-200'
                    }`}
                  >
                    <div className="text-[10px] font-bold opacity-80">Ngày {i + 1}</div>
                    <div className="mt-1 font-extrabold text-amber-300">{amt / 1000}K</div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Hộp quà may mắn & Nhiệm vụ hằng ngày */}
        {data && (
          <div className="grid gap-4 md:grid-cols-2">
            <section className="flex flex-col justify-between rounded-3xl border border-amber-300/30 bg-gradient-to-b from-amber-950/40 to-black/45 p-4">
              <div>
                <h2 className="text-base font-extrabold text-amber-300">Hộp quà may mắn mỗi ngày</h2>
                <p className="mt-1 text-xs text-slate-300">Mở 1 lần mỗi ngày nhận ngẫu nhiên từ <b>200.000</b> đến <b>1.000.000</b> vàng ảo.</p>
              </div>
              <button
                type="button"
                disabled={data.luckyBoxClaimed || busyKey === 'luckyBox' || data.dailyGrantRemaining <= 0}
                onClick={() => void claim('luckyBox')}
                className="btn-primary mt-4 min-h-[44px] w-full rounded-xl text-sm font-extrabold disabled:opacity-45"
              >
                {data.luckyBoxClaimed ? '✓ Đã mở hộp quà hôm nay' : busyKey === 'luckyBox' ? 'Đang mở…' : 'Mở Hộp quà ngay'}
              </button>
            </section>

            <section className="rounded-3xl border border-white/15 bg-black/35 p-4 space-y-2.5">
              <h2 className="text-base font-extrabold text-amber-300">Nhiệm vụ học &amp; chơi hằng ngày</h2>
              {data.missions.map((m) => {
                const ready = m.progress >= m.target && !m.claimed;
                return (
                  <div key={m.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs">
                    <div>
                      <div className="font-bold text-white">{m.title}</div>
                      <div className="text-[11px] text-slate-300">
                        Tiến độ: <b>{Math.min(m.progress, m.target)}/{m.target}</b> · Thưởng <b className="text-amber-300">+{formatGold(m.reward)}</b>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!ready || busyKey === m.id || data.dailyGrantRemaining <= 0}
                      onClick={() => void claim('mission', m.id)}
                      className={`min-h-[34px] shrink-0 rounded-lg px-3 font-extrabold ${ready ? 'btn-primary' : 'btn-secondary opacity-50'}`}
                    >
                      {m.claimed ? 'Đã nhận' : ready ? 'Nhận' : 'Chưa xong'}
                    </button>
                  </div>
                );
              })}
            </section>
          </div>
        )}

        <footer className="pb-4 text-center text-xs text-white/55">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}
