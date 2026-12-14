import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type BackendStatus, getBackendStatus, subscribeBackendStatus } from '../../api/client';
import { useAuth } from '../../auth/authStore';
import { type Screen, useApp } from '../../store/appStore';
import { useSettings } from '../../store/settingsStore';
import { useWallet } from '../../wallet/walletStore';
import { Avatar } from '../components/Avatar';
import { DISCLAIMER } from '../components/Dialog';
import { formatGold, shortGold } from '../format';
import { CoinMark, Icon, type IconName } from './Icon';
import { useHideOnScroll, useRollingNumber } from './motion';
import { resolveTheme } from './preferences';

/** Con dấu son — dấu hiệu thương hiệu. */
export function Seal({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="36" height="36" rx="7" fill="#b5351e" />
      <rect x="5.5" y="5.5" width="29" height="29" rx="4" fill="none" stroke="#f2e9da" strokeOpacity="0.85" strokeWidth="1.6" />
      <text x="20" y="26.5" textAnchor="middle" fontSize="17" fontWeight="800" fill="#f2e9da" fontFamily="'Phudu Variable', sans-serif">
        SB
      </text>
    </svg>
  );
}

export type NavKey = 'play' | 'learn' | 'rewards' | 'rank' | 'me';

const NAV: { key: NavKey; label: string; icon: IconName; screen: Screen }[] = [
  { key: 'play', label: 'Chơi', icon: 'cards', screen: 'lobby' },
  { key: 'rewards', label: 'Quà', icon: 'gift', screen: 'rewards' },
  { key: 'rank', label: 'Xếp hạng', icon: 'trophy', screen: 'leaderboard' },
  { key: 'me', label: 'Tôi', icon: 'user', screen: 'profile' },
];

export function useShownBalance(): number {
  const user = useAuth((a) => a.user);
  const balance = useWallet((w) => w.balance);
  return user ? user.balance : balance;
}

function WalletPill() {
  const go = useApp((s) => s.go);
  const real = useShownBalance();
  const bal = useRollingNumber(real);
  return (
    <button
      type="button"
      onClick={() => go('wallet')}
      className="flex min-h-[44px] items-center gap-2 rounded-full border border-vang/40 bg-then px-3.5 transition hover:border-vang/70"
      aria-label={`Ví: ${formatGold(real)} vàng ảo. Mở lịch sử ví`}
    >
      <CoinMark size={20} spin />
      <span className="font-display text-lg font-bold tabular text-vang">{formatGold(bal)}</span>
    </button>
  );
}

function ProfileButton() {
  const go = useApp((s) => s.go);
  const user = useAuth((a) => a.user);
  const openAuth = useAuth((a) => a.openAuth);
  if (!user) {
    return (
      <button type="button" onClick={() => openAuth('login')} className="btn-secondary min-h-[44px] rounded-full px-4 text-sm font-semibold">
        Đăng nhập
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => go('profile')}
      className="flex min-h-[44px] items-center gap-2 rounded-full py-1 pl-1 pr-1 transition hover:bg-line/5 lg:pr-3"
      aria-label={`Hồ sơ của ${user.displayName}`}
    >
      <span className="h-9 w-9 overflow-hidden rounded-full ring-2" style={{ ['--tw-ring-color' as string]: user.vipRing }}>
        {user.avatarImage ? <img src={user.avatarImage} alt="" className="h-full w-full object-cover" /> : <Avatar variant={user.avatarVariant} human />}
      </span>
      <span className="hidden max-w-[10rem] truncate text-sm font-semibold lg:inline">{user.displayName}</span>
    </button>
  );
}

/** Nút đổi nhanh sáng/tối (chọn "theo máy" nằm trong Cài đặt). */
export function ThemeToggle() {
  const theme = useSettings((s) => s.theme);
  const set = useSettings((s) => s.set);
  const isLight = resolveTheme(theme) === 'light';
  return (
    <button
      type="button"
      onClick={() => set({ theme: isLight ? 'dark' : 'light' })}
      className="btn-ghost h-11 w-11 rounded-full text-tro hover:text-trung"
      aria-label={isLight ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
      title={isLight ? 'Giao diện tối' : 'Giao diện sáng'}
    >
      <Icon name={isLight ? 'moon' : 'sun'} />
    </button>
  );
}

/** Chỉ báo khi mất kết nối máy chủ (khi ổn thì im lặng). */
function OfflineNotice() {
  const [status, setStatus] = useState<BackendStatus>(getBackendStatus);
  useEffect(() => subscribeBackendStatus(setStatus), []);
  if (status !== 'offline') return null;
  return (
    <div className="border-b border-son/40 bg-son/15 px-4 py-2 text-center text-sm text-trung">
      Không kết nối được máy chủ. Bạn vẫn chơi được với máy; bàn Live, phòng Online và quà tạm dừng.
    </div>
  );
}

/**
 * Khung chung cho các trang ngoài bàn chơi.
 * Máy tính: điều hướng trên thanh đầu. Điện thoại: thanh điều hướng dưới (4 mục).
 */
export function AppShell({ active, children, wide }: { active?: NavKey; children: ReactNode; wide?: boolean }) {
  const go = useApp((s) => s.go);
  const mainRef = useRef<HTMLElement>(null);
  const hidden = useHideOnScroll(mainRef);
  const width = wide ? 'max-w-7xl' : 'max-w-6xl';
  return (
    <div className="relative flex h-full flex-col bg-then">
      <a href="#noi-dung" className="sr-only-focusable fixed left-3 top-3 z-50 rounded-lg bg-then-3 px-4 py-3 font-semibold text-trung">
        Bỏ qua tới nội dung chính
      </a>
      <header
        className={`vt-dau-trang absolute inset-x-0 top-0 z-30 border-b border-line/[0.07] bg-then/90 backdrop-blur-md transition-transform duration-[var(--dur-vua)] ease-[var(--ease-ra)] focus-within:translate-y-0 ${
          hidden ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className={`mx-auto flex h-16 items-center gap-3 px-4 ${width}`}>
          <button type="button" onClick={() => go('landing')} className="flex shrink-0 items-center gap-2.5" aria-label="Về trang giới thiệu">
            <Seal />
            <span className="hidden font-display text-xl font-bold leading-none text-trung sm:inline">Sảnh Bài Việt</span>
          </button>
          <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Điều hướng chính">
            {NAV.map((n) => (
              <button
                key={n.key}
                type="button"
                onClick={() => go(n.screen)}
                aria-current={active === n.key ? 'page' : undefined}
                className={`relative flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-[15px] font-semibold transition-colors ${
                  active === n.key ? 'text-trung' : 'text-tro hover:text-trung'
                }`}
              >
                <Icon name={n.icon} size={18} />
                {n.label}
                {active === n.key && <span className="absolute inset-x-3 -bottom-[11px] h-[2px] rounded bg-vang" />}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <WalletPill />
            <span className="hidden sm:inline-flex">
              <ThemeToggle />
            </span>
            <button type="button" onClick={() => go('settings')} className="btn-ghost inline-flex h-11 w-11 rounded-full text-tro hover:text-trung" aria-label="Cài đặt">
              <Icon name="settings" />
            </button>
            <ProfileButton />
          </div>
        </div>
      </header>

      <main ref={mainRef} id="noi-dung" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto pt-16 outline-none scroll-thin">
        <OfflineNotice />
        <div className={`mx-auto px-4 pb-28 pt-6 lg:pb-10 ${width}`}>
          {children}
          <footer className="mt-12 border-t border-line/[0.07] pt-5 text-center text-sm text-tro">{DISCLAIMER}</footer>
        </div>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line/[0.08] bg-then/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        aria-label="Điều hướng chính"
      >
        {NAV.map((n) => (
          <button
            key={n.key}
            type="button"
            onClick={() => go(n.screen)}
            aria-current={active === n.key ? 'page' : undefined}
            className={`flex min-h-[58px] flex-col items-center justify-center gap-1 text-[12px] font-semibold transition-colors ${active === n.key ? 'text-vang' : 'text-tro'}`}
          >
            <Icon name={n.icon} size={22} />
            {n.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

/** Tiêu đề trang: chữ Phudu lớn + một câu mô tả; hành động phụ bên phải. */
export function PageTitle({ title, lead, actions }: { title: string; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="font-display text-[34px] font-bold leading-[1.05] text-trung sm:text-[42px]">{title}</h1>
        {lead && <p className="mt-2 text-[15px] leading-relaxed text-tro">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Thanh tab phụ trong một khu (vd Học: Bài học / Thế bài). */
export function SubTabs<T extends string>({ value, items, onChange }: { value: T; items: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="mb-6 flex gap-1 border-b border-line/[0.08]" role="tablist">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          role="tab"
          aria-selected={value === it.value}
          onClick={() => onChange(it.value)}
          className={`relative min-h-[44px] px-3 text-[15px] font-semibold transition ${value === it.value ? 'text-trung' : 'text-tro hover:text-trung'}`}
        >
          {it.label}
          {value === it.value && <span className="absolute inset-x-2 -bottom-px h-[2px] rounded bg-vang" />}
        </button>
      ))}
    </div>
  );
}

/** Số vàng có đồng xu — dùng thống nhất ở mọi nơi hiện tiền. */
export function Gold({ value, size = 'md', signed, short }: { value: number; size?: 'sm' | 'md' | 'lg' | 'xl'; signed?: boolean; short?: boolean }) {
  const cls = { sm: 'text-sm', md: 'text-base', lg: 'text-2xl', xl: 'text-4xl' }[size];
  const coin = { sm: 13, md: 15, lg: 20, xl: 28 }[size];
  const sign = signed && value > 0 ? '+' : '';
  const color = signed ? (value > 0 ? 'text-vang' : value < 0 ? 'text-son-sang' : 'text-tro') : 'text-vang';
  return (
    <span className={`inline-flex items-center gap-1.5 font-display font-bold tabular ${cls} ${color}`}>
      <CoinMark size={coin} />
      {sign}
      {short ? shortGold(value) : formatGold(value)}
    </span>
  );
}
