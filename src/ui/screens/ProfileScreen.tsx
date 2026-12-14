import { useState } from 'react';
import { useAuth } from '../../auth/authStore';
import { VIP_FORMULA_TEXT, VIP_TIERS } from '../../shared/vip';
import { useApp } from '../../store/appStore';
import { Avatar } from '../components/Avatar';
import { formatGold } from '../format';
import { AppShell, Gold, PageTitle } from '../kit/AppShell';
import { Icon } from '../kit/Icon';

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

  const quickLinks = (
    <div className="grid gap-3 sm:grid-cols-3">
      {(
        [
          ['wallet', 'history', 'Lịch sử đã chơi', 'Các phiên và sổ giao dịch vàng.'],
          ['stats', 'chart', 'Thống kê lãi lỗ', 'Lãi lỗ từng trò, kỹ năng Tiến Lên.'],
          ['settings', 'settings', 'Cài đặt', 'Âm thanh, giao diện, luật chơi.'],
        ] as const
      ).map(([screen, icon, title, hint]) => (
        <button key={screen} type="button" onClick={() => go(screen)} className="surface flex items-center gap-3 p-4 text-left transition hover:bg-then-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-then text-vang">
            <Icon name={icon} size={20} />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-trung">{title}</span>
            <span className="block text-[13px] text-tro">{hint}</span>
          </span>
        </button>
      ))}
    </div>
  );

  if (!user) {
    return (
      <AppShell active="me">
        <PageTitle title="Tôi" lead="Hồ sơ, cấp VIP và lịch sử chơi của bạn." />
        <section className="surface mb-6 flex flex-col items-center gap-5 px-6 py-10 text-center sm:flex-row sm:text-left">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full ring-4 ring-vang/40">
            <Avatar variant={0} human />
          </div>
          <div className="max-w-lg">
            <h2 className="font-display text-[26px] font-bold leading-tight text-trung">Bạn đang chơi với tư cách khách</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-tro">
              Tạo tài khoản để đặt tên hiển thị, chọn ảnh đại diện, lên cấp VIP, nhận quà mỗi ngày và giữ tiến độ trên mọi máy.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
              <button type="button" onClick={() => auth.openAuth('register')} className="btn-primary min-h-[48px] rounded-xl px-6 font-bold">
                Tạo tài khoản
              </button>
              <button type="button" onClick={() => auth.openAuth('login')} className="btn-secondary min-h-[48px] rounded-xl px-5 font-semibold">
                Đăng nhập
              </button>
            </div>
          </div>
        </section>
        {quickLinks}
      </AppShell>
    );
  }

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(null);
    try {
      setAvatarImg(await resizeImageToDataUrl(file));
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Không tải được ảnh.' });
    }
  };

  const onSave = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await auth.updateProfile({ displayName: name, avatarVariant: variant, avatarImage: avatarImg });
      if (res.ok) setMsg({ ok: true, text: 'Đã lưu hồ sơ.' });
      else setMsg({ ok: false, text: res.error ?? 'Không lưu được hồ sơ. Thử lại sau ít phút.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell active="me">
      <PageTitle
        title="Tôi"
        lead="Hồ sơ, cấp VIP và lịch sử chơi của bạn."
        actions={
          <button
            type="button"
            onClick={async () => {
              await auth.logout();
              go('landing');
            }}
            className="btn-secondary min-h-[44px] rounded-xl px-4 font-semibold"
          >
            Đăng xuất
          </button>
        }
      />

      {/* Thẻ hồ sơ + VIP */}
      <section className="surface mb-6 p-5 sm:p-6" aria-label="Hồ sơ">
        <div className="flex flex-wrap items-center gap-5">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full ring-4" style={{ ['--tw-ring-color' as string]: user.vipRing }}>
            {avatarImg ? <img src={avatarImg} alt="" className="h-full w-full object-cover" /> : <Avatar variant={variant} human />}
          </div>
          <div className="min-w-0 flex-1 basis-[240px]">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-display text-[28px] font-bold leading-tight text-trung">{user.displayName}</span>
              <span className="rounded-full border border-vang/50 px-3 py-0.5 text-[13px] font-semibold text-vang">{user.vipName}</span>
            </p>
            <p className="text-[14px] text-tro">{user.email}</p>
            <div className="mt-3">
              <div className="mb-1.5 flex flex-wrap justify-between gap-2 text-[13px]">
                <span className="text-trung">Điểm VIP {formatGold(user.vipPoints)}</span>
                <span className="text-tro">
                  {user.nextVipName ? `Tới ${user.nextVipName} cần ${formatGold(user.nextVipPoints ?? 0)}` : 'Đã ở bậc cao nhất'}
                </span>
              </div>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-then-4"
                role="progressbar"
                aria-label="Tiến độ lên bậc VIP"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(user.vipProgress * 100)}
              >
                <div className="h-full rounded-full bg-vang" style={{ width: `${Math.round(user.vipProgress * 100)}%` }} />
              </div>
            </div>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div className="rounded-xl bg-then px-4 py-3">
            <dt className="text-[13px] text-tro">Số dư ví</dt>
            <dd className="mt-1">
              <Gold value={user.balance} />
            </dd>
          </div>
          <div className="rounded-xl bg-then px-4 py-3">
            <dt className="text-[13px] text-tro">Tiến Lên</dt>
            <dd className="mt-1 font-display text-[18px] font-bold tabular text-trung">
              {user.tienLenWins}/{user.tienLenGames} thắng, {user.tienLenWinRate}%
            </dd>
          </div>
          <div className="rounded-xl bg-then px-4 py-3">
            <dt className="text-[13px] text-tro">Học</dt>
            <dd className="mt-1 font-display text-[18px] font-bold tabular text-trung">
              {user.lessonsDone}/10 bài, {user.puzzlesSolved}/16 thế
            </dd>
          </div>
          <div className="rounded-xl bg-then px-4 py-3">
            <dt className="text-[13px] text-tro">Baccarat và Tài Xỉu</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-x-2 font-display text-[18px] font-bold tabular text-trung">
              {user.chanceGames} ván <Gold value={user.chanceNetProfit} size="sm" signed />
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-[13px] leading-relaxed text-tro">{VIP_FORMULA_TEXT}</p>
      </section>

      <div className="mb-6">{quickLinks}</div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Tên & ảnh đại diện */}
        <section className="surface p-5 sm:p-6" aria-labelledby="ho-so-sua">
          <h2 id="ho-so-sua" className="mb-4 font-display text-[22px] font-bold text-trung">
            Tên và ảnh đại diện
          </h2>
          <label htmlFor="prof-name" className="mb-1.5 block text-[14px] font-semibold text-trung">
            Tên hiển thị
          </label>
          <input
            id="prof-name"
            type="text"
            value={name}
            maxLength={28}
            autoComplete="nickname"
            onChange={(e) => setName(e.target.value)}
            aria-describedby="prof-name-hint"
            className="min-h-[48px] w-full max-w-md rounded-xl border border-line/15 bg-then px-4 text-[16px] text-trung outline-none transition focus:border-vang"
          />
          <p id="prof-name-hint" className="mt-1 text-[13px] text-tro">
            Từ 2 tới 28 ký tự.
          </p>

          <p className="mb-2 mt-5 text-[14px] font-semibold text-trung">Chọn ảnh có sẵn</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {Array.from({ length: 8 }).map((_, i) => {
              const on = !avatarImg && variant === i;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setAvatarImg(null);
                    setVariant(i);
                  }}
                  aria-pressed={on}
                  className={`aspect-square overflow-hidden rounded-full border-2 p-0.5 transition ${on ? 'border-vang' : 'border-line/15 opacity-80 hover:opacity-100'}`}
                  aria-label={`Ảnh mẫu ${i + 1}`}
                >
                  <Avatar variant={i} human={i === 0} />
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="btn-secondary inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl px-4 font-semibold focus-within:outline focus-within:outline-2 focus-within:outline-vang">
              <Icon name="upload" size={18} />
              Tải ảnh của bạn
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onUpload} className="sr-only" />
            </label>
            {avatarImg && (
              <button type="button" onClick={() => setAvatarImg(null)} className="btn-ghost min-h-[46px] rounded-xl px-3 font-semibold">
                Dùng ảnh có sẵn
              </button>
            )}
          </div>
          <p className="mt-1 text-[13px] text-tro">PNG, JPEG hoặc WebP, tối đa 5MB. Ảnh được thu nhỏ ngay trên máy bạn.</p>

          {msg && (
            <p role={msg.ok ? 'status' : 'alert'} className={`mt-4 rounded-xl px-4 py-2.5 text-[14px] ${msg.ok ? 'bg-ngoc/15 text-trung' : 'bg-son/20 text-trung'}`}>
              {msg.text}
            </p>
          )}

          <button type="button" disabled={busy} onClick={() => void onSave()} className="btn-primary mt-5 min-h-[48px] rounded-xl px-6 font-bold">
            {busy ? 'Đang lưu…' : 'Lưu hồ sơ'}
          </button>
        </section>

        {/* Bậc VIP */}
        <section className="surface p-5 sm:p-6" aria-labelledby="ho-so-vip">
          <h2 id="ho-so-vip" className="mb-4 font-display text-[22px] font-bold text-trung">
            Bảy bậc VIP
          </h2>
          <ol className="space-y-1.5">
            {VIP_TIERS.map((t) => {
              const mine = user.vipLevel === t.level;
              return (
                <li
                  key={t.level}
                  className={`flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-[14px] ${mine ? 'bg-then-3 shadow-[inset_0_0_0_1.5px_rgba(216,166,72,0.6)]' : 'bg-then'}`}
                >
                  <span className="flex items-center gap-2.5 font-semibold text-trung">
                    <span className="h-3 w-3 rounded-full" style={{ background: t.ringColor }} aria-hidden="true" />
                    {t.name.replace(' · ', ', ')}
                    {mine && <span className="text-[12px] font-semibold text-vang">Bạn ở đây</span>}
                  </span>
                  <span className="tabular text-tro">từ {formatGold(t.minPoints)}</span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </AppShell>
  );
}
