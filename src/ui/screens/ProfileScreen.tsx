import { useState } from 'react';
import { useAuth } from '../../auth/authStore';
import { VIP_FORMULA_TEXT, VIP_TIERS } from '../../shared/vip';
import { useApp } from '../../store/appStore';
import { Avatar } from '../components/Avatar';
import { DISCLAIMER } from '../components/Dialog';
import { formatGold, signedGold } from '../format';

/** Nén ảnh tải lên thành 160×160 JPEG (< 40KB) ngay trên trình duyệt. */
async function resizeImageToDataUrl(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|jpg|webp)$/.test(file.type)) {
    throw new Error('Chỉ chấp nhận ảnh PNG, JPEG hoặc WebP.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('File gốc tối đa 5MB.');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không đọc được file ảnh.'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Trình duyệt không hỗ trợ nén ảnh.');
    const size = Math.min(img.width, img.height);
    const sx = (img.width - size) / 2;
    const sy = (img.height - size) / 2;
    ctx.drawImage(img, sx, sy, size, size, 0, 0, 160, 160);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ProfileScreen() {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const user = auth.user;

  const [name, setName] = useState(user?.displayName ?? '');
  const [variant, setVariant] = useState(user?.avatarVariant ?? 0);
  const [avatarImg, setAvatarImg] = useState<string | null>(user?.avatarImage ?? null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!user) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-[#071510] p-6 text-center text-white">
        <h1 className="text-2xl font-extrabold text-amber-300">Hồ sơ &amp; Cài đặt Avatar</h1>
        <p className="max-w-md text-sm text-slate-300">Đăng nhập hoặc đăng ký tài khoản để đổi tên hiển thị, tùy chỉnh Avatar, mở khoá khung VIP và đồng bộ tiến độ học riêng của bạn.</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => auth.openAuth('login')} className="btn-primary min-h-[44px] rounded-xl px-5 font-extrabold">
            Đăng nhập / Đăng ký
          </button>
          <button type="button" onClick={() => go('lobby')} className="btn-secondary min-h-[44px] rounded-xl px-5 font-bold">
            ← Về Sảnh
          </button>
        </div>
      </div>
    );
  }

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setAvatarImg(dataUrl);
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Lỗi tải ảnh.' });
    }
  };

  const onSave = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await auth.updateProfile({ displayName: name, avatarVariant: variant, avatarImage: avatarImg });
      if (res.ok) setMsg({ ok: true, text: 'Đã lưu hồ sơ và Avatar thành công!' });
      else setMsg({ ok: false, text: res.error ?? 'Không lưu được hồ sơ.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#12402d_0%,#071510_75%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-amber-300/20 bg-black/45 px-4 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go('lobby')} className="btn-secondary min-h-[40px] rounded-full px-4 text-sm font-bold">
            ← Sảnh
          </button>
          <h1 className="text-lg font-extrabold text-amber-300">Hồ sơ cá nhân &amp; Cấp VIP</h1>
        </div>
        <button
          type="button"
          onClick={async () => {
            await auth.logout();
            go('landing');
          }}
          className="btn-danger min-h-[38px] rounded-xl px-4 text-xs font-extrabold"
        >
          Đăng xuất
        </button>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-5">
        {/* Thẻ hồ sơ + VIP */}
        <section className="rounded-3xl border border-amber-300/35 bg-black/40 p-5">
          <div className="flex flex-wrap items-center gap-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full ring-4 shadow-xl" style={{ ['--tw-ring-color' as string]: user.vipRing }}>
              {avatarImg ? <img src={avatarImg} alt="" className="h-full w-full object-cover" /> : <Avatar variant={variant} human />}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-extrabold text-white">{user.displayName}</h2>
                <span className="rounded-full border border-amber-300/60 bg-amber-400/20 px-3 py-0.5 text-xs font-extrabold text-amber-200">
                  {user.vipName}
                </span>
              </div>
              <div className="text-xs text-slate-300">{user.email}</div>
              <div className="pt-1">
                <div className="mb-1 flex justify-between text-xs font-bold">
                  <span className="text-amber-200">Điểm VIP: {formatGold(user.vipPoints)}</span>
                  <span className="text-emerald-300">
                    {user.nextVipName ? `Tiếp theo: ${user.nextVipName} (${formatGold(user.nextVipPoints ?? 0)})` : 'Đạt bậc cao nhất!'}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400" style={{ width: `${Math.round(user.vipProgress * 100)}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-center text-xs">
            <div className="rounded-2xl bg-white/5 p-3">
              <div className="text-slate-400">Số dư ví</div>
              <div className="mt-1 text-base font-extrabold text-amber-300">{formatGold(user.balance)}</div>
            </div>
            <div className="rounded-2xl bg-white/5 p-3">
              <div className="text-slate-400">Tiến Lên (kỹ năng)</div>
              <div className="mt-1 text-base font-extrabold text-emerald-300">
                {user.tienLenWins}/{user.tienLenGames} ({user.tienLenWinRate}%)
              </div>
            </div>
            <div className="rounded-2xl bg-white/5 p-3">
              <div className="text-slate-400">Học tập</div>
              <div className="mt-1 text-base font-extrabold text-sky-300">
                {user.lessonsDone}/10 bài · {user.puzzlesSolved}/16 thế
              </div>
            </div>
            <div className="rounded-2xl bg-white/5 p-3">
              <div className="text-slate-400">Baccarat &amp; Tài Xỉu</div>
              <div className="mt-1 text-base font-extrabold text-white">
                {user.chanceGames} ván ({signedGold(user.chanceNetProfit)})
              </div>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-slate-400">{VIP_FORMULA_TEXT}</p>
        </section>

        {/* Chỉnh sửa tên & Avatar */}
        <section className="rounded-3xl border border-white/15 bg-black/35 p-5 space-y-4">
          <h2 className="text-lg font-extrabold text-amber-300">Chỉnh tên hiển thị &amp; Ảnh đại diện (Avatar)</h2>

          <div>
            <label htmlFor="prof-name" className="mb-1 block text-xs font-bold text-slate-300">
              Tên hiển thị (2–28 ký tự)
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full max-w-md rounded-xl border border-white/20 bg-black/45 px-3 text-sm text-white outline-none focus:border-amber-300"
            />
          </div>

          <div>
            <div className="mb-2 text-xs font-bold text-slate-300">Chọn Avatar SVG có sẵn</div>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
              {Array.from({ length: 8 }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setAvatarImg(null);
                    setVariant(i);
                  }}
                  className={`aspect-square overflow-hidden rounded-full border-2 p-0.5 transition ${
                    !avatarImg && variant === i ? 'border-amber-300 scale-105 ring-2 ring-amber-300/60' : 'border-white/15 opacity-80 hover:opacity-100'
                  }`}
                  aria-label={`Chọn avatar mẫu ${i + 1}`}
                >
                  <Avatar variant={i} human={i === 0} />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="btn-secondary inline-flex min-h-[40px] cursor-pointer items-center rounded-xl px-4 text-xs font-bold">
              Tải ảnh đại diện (PNG/JPG/WebP)
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onUpload} className="hidden" />
            </label>
            {avatarImg && (
              <button type="button" onClick={() => setAvatarImg(null)} className="btn-secondary min-h-[40px] rounded-xl px-3 text-xs font-bold">
                Dùng lại Avatar SVG
              </button>
            )}
          </div>

          {msg && (
            <div className={`rounded-xl px-3 py-2 text-xs font-bold ${msg.ok ? 'bg-emerald-500/20 text-emerald-200' : 'bg-red-500/20 text-red-200'}`}>
              {msg.text}
            </div>
          )}

          <button type="button" disabled={busy} onClick={() => void onSave()} className="btn-primary min-h-[44px] rounded-xl px-6 text-sm font-extrabold">
            {busy ? 'Đang lưu…' : 'Lưu thay đổi hồ sơ'}
          </button>
        </section>

        {/* Bảng quy định 7 bậc VIP */}
        <section className="rounded-3xl border border-white/15 bg-black/30 p-4">
          <h3 className="mb-3 text-sm font-extrabold text-amber-300">Bảng quy định 7 bậc VIP</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {VIP_TIERS.map((t) => (
              <div key={t.level} className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${t.badgeBg} ${user.vipLevel === t.level ? 'ring-2 ring-amber-300' : ''}`}>
                <span className={`font-extrabold ${t.badgeText}`}>{t.name}</span>
                <span className="text-white/80">{formatGold(t.minPoints)}+ điểm</span>
              </div>
            ))}
          </div>
        </section>

        <footer className="pb-4 text-center text-xs text-white/55">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}
