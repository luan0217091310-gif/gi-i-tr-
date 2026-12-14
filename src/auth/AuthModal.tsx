import { useState } from 'react';
import { APP_BRAND } from '../shared/vip';
import { Dialog } from '../ui/components/Dialog';
import { useAuth } from './authStore';

export function AuthModal() {
  const mode = useAuth((s) => s.authModal);
  const openAuth = useAuth((s) => s.openAuth);
  const closeAuth = useAuth((s) => s.closeAuth);
  const login = useAuth((s) => s.login);
  const register = useAuth((s) => s.register);

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!mode) return null;
  const isReg = mode === 'register';

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!email.trim() || !email.includes('@')) {
      setErr('Vui lòng nhập email hợp lệ.');
      return;
    }
    if (isReg && displayName.trim().length < 2) {
      setErr('Tên hiển thị cần ít nhất 2 ký tự.');
      return;
    }
    if (password.length < 6) {
      setErr('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    setBusy(true);
    try {
      const res = isReg ? await register(email, displayName, password) : await login(email, password);
      if (!res.ok) setErr(res.error ?? 'Có lỗi xảy ra.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title={isReg ? `Đăng ký — ${APP_BRAND}` : `Đăng nhập — ${APP_BRAND}`} onClose={closeAuth}>
      <div className="space-y-4">
        <div className="flex gap-1.5 rounded-xl bg-black/40 p-1">
          <button
            type="button"
            onClick={() => {
              setErr(null);
              openAuth('login');
            }}
            className={`min-h-[40px] flex-1 rounded-lg text-sm font-bold transition ${!isReg ? 'bg-amber-400 text-amber-950' : 'text-slate-200 hover:bg-white/10'}`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setErr(null);
              openAuth('register');
            }}
            className={`min-h-[40px] flex-1 rounded-lg text-sm font-bold transition ${isReg ? 'bg-amber-400 text-amber-950' : 'text-slate-200 hover:bg-white/10'}`}
          >
            Đăng ký tài khoản
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          {isReg && (
            <div>
              <label htmlFor="auth-name" className="mb-1 block text-xs font-bold text-amber-200">
                Tên hiển thị trong bàn chơi
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="nickname"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="VD: Hữu Luân"
                className="min-h-[44px] w-full rounded-xl border border-white/20 bg-black/45 px-3 text-sm text-white outline-none focus:border-amber-300"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1 block text-xs font-bold text-amber-200">
              Email tài khoản
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ban@example.com"
              className="min-h-[44px] w-full rounded-xl border border-white/20 bg-black/45 px-3 text-sm text-white outline-none focus:border-amber-300"
            />
          </div>

          <div>
            <label htmlFor="auth-pass" className="mb-1 block text-xs font-bold text-amber-200">
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <div className="relative">
              <input
                id="auth-pass"
                type={showPwd ? 'text' : 'password'}
                autoComplete={isReg ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="min-h-[44px] w-full rounded-xl border border-white/20 bg-black/45 px-3 pr-16 text-sm text-white outline-none focus:border-amber-300"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-white/10 px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-white/20"
              >
                {showPwd ? 'Ẩn' : 'Hiện'}
              </button>
            </div>
          </div>

          {err && (
            <div role="alert" className="rounded-xl border border-red-400/50 bg-red-950/60 px-3 py-2 text-xs font-semibold text-red-200">
              {err}
            </div>
          )}

          <button type="submit" disabled={busy} className="btn-primary min-h-[46px] w-full rounded-xl text-base font-extrabold">
            {busy ? 'Đang xử lý…' : isReg ? 'Tạo tài khoản (+1.000.000 vàng ảo)' : 'Đăng nhập ngay'}
          </button>
        </form>

        <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-slate-300">
          {isReg
            ? 'Tài khoản mới có ví riêng 1.000.000 vàng ảo, lưu hồ sơ/avatar, nhận ưu đãi tối đa 5.000.000 điểm ảo mỗi ngày và xếp hạng VIP.'
            : 'Phiên đăng nhập được bảo vệ bằng token có hạn 7 ngày và có thể đăng xuất thu hồi ngay lập tức.'}
        </div>

        <button type="button" onClick={closeAuth} className="btn-secondary min-h-[40px] w-full rounded-xl text-xs font-bold">
          Tiếp tục chơi thử với tư cách Khách
        </button>
      </div>
    </Dialog>
  );
}
