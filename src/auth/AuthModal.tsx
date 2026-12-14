import { useState } from 'react';
import { Dialog, Segmented } from '../ui/components/Dialog';
import { formatGold } from '../ui/format';
import { TextField } from '../ui/kit/Field';
import { WALLET_CONFIG } from '../wallet/wallet.config';
import { useAuth } from './authStore';

type FieldKey = 'name' | 'email' | 'password' | 'form';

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
  const [err, setErr] = useState<{ field: FieldKey; text: string } | null>(null);

  if (!mode) return null;
  const isReg = mode === 'register';
  const errFor = (f: FieldKey) => (err?.field === f ? err.text : null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (isReg && displayName.trim().length < 2) return setErr({ field: 'name', text: 'Tên hiển thị cần ít nhất 2 ký tự.' });
    if (!email.trim() || !email.includes('@')) return setErr({ field: 'email', text: 'Nhập email có dạng ten@vidu.com.' });
    if (password.length < 6) return setErr({ field: 'password', text: 'Mật khẩu cần ít nhất 6 ký tự.' });
    setBusy(true);
    try {
      const res = isReg ? await register(email, displayName, password) : await login(email, password);
      if (!res.ok) setErr({ field: 'form', text: res.error ?? 'Không thực hiện được. Thử lại sau ít phút.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title={isReg ? 'Tạo tài khoản' : 'Đăng nhập'} onClose={closeAuth}>
      <Segmented
        label="Chọn đăng nhập hoặc đăng ký"
        value={mode}
        onChange={(m) => {
          setErr(null);
          openAuth(m);
        }}
        options={[
          { value: 'login', label: 'Đăng nhập' },
          { value: 'register', label: 'Đăng ký' },
        ]}
      />

      <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
        {isReg && (
          <TextField
            label="Tên hiển thị"
            hint="Tên này hiện ở bàn chơi và bảng xếp hạng."
            type="text"
            autoComplete="nickname"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            error={errFor('name')}
          />
        )}
        <TextField label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errFor('email')} />
        <TextField
          label="Mật khẩu"
          hint={isReg ? 'Ít nhất 6 ký tự.' : undefined}
          type={showPwd ? 'text' : 'password'}
          autoComplete={isReg ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errFor('password')}
          right={
            <button type="button" onClick={() => setShowPwd((v) => !v)} className="btn-ghost min-h-[40px] rounded-lg px-3 text-sm font-semibold text-tro" aria-pressed={showPwd}>
              {showPwd ? 'Ẩn' : 'Hiện'}
            </button>
          }
        />

        {errFor('form') && (
          <p role="alert" className="rounded-xl border border-son-sang/50 bg-son/15 px-3.5 py-2.5 text-sm text-trung">
            {errFor('form')}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-primary min-h-[52px] w-full rounded-xl text-[17px] font-bold">
          {busy ? 'Đang xử lý…' : isReg ? 'Tạo tài khoản' : 'Đăng nhập'}
        </button>
        {isReg && <p className="text-center text-sm text-tro">Tài khoản mới có sẵn {formatGold(WALLET_CONFIG.initialBalance)} vàng ảo.</p>}
      </form>

      <div className="mt-5 border-t border-line/[0.08] pt-4">
        <button type="button" onClick={closeAuth} className="btn-ghost min-h-[48px] w-full rounded-xl text-[15px] font-semibold text-tro">
          Chơi thử không cần tài khoản
        </button>
      </div>
    </Dialog>
  );
}
