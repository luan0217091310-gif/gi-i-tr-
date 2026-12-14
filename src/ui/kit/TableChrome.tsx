import { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { playSfx } from '../../audio/sound';
import { useAuth } from '../../auth/authStore';
import { Dialog, Segmented, Toggle } from '../components/Dialog';
import { useSettings } from '../../store/settingsStore';
import { useWallet } from '../../wallet/walletStore';
import { formatGold } from '../format';
import { Gold } from './AppShell';
import { useRollingNumber } from './motion';
import { CoinMark, Icon } from './Icon';
import { usePrefersReducedMotion } from './preferences';

export type LivePhase = 'betting' | 'action' | 'reveal';

/** Thanh đầu bàn chơi: gọn một hàng; mọi điều khiển phụ là nút biểu tượng có nhãn. */
export function TableHeader({
  onBack,
  backLabel,
  title,
  meta,
  phase,
  actions,
  gain,
  settings,
  balanceOverride,
}: {
  onBack: () => void;
  backLabel: string;
  title: string;
  meta?: ReactNode;
  phase?: ReactNode;
  actions?: ReactNode;
  /** Vàng vừa thắng: số dư sáng lên và hiện "+X" ngay dưới. */
  gain?: { key: string; net: number } | null;
  /** Mục cài đặt riêng của bàn (cách mở bài, giờ mỗi lượt…), hiện trong hộp Cài đặt. */
  settings?: ReactNode;
  /** Hiển thị số vàng trên bàn (dành cho bàn solo Tiến Lên / Baccarat học). */
  balanceOverride?: number;
}) {
  const [showSettings, setShowSettings] = useState(false);
  const user = useAuth((a) => a.user);
  const walletBal = useWallet((w) => w.balance);
  const sound = useSettings((s) => s.sound);
  const set = useSettings((s) => s.set);
  const realBalance = balanceOverride ?? (user ? user.balance : walletBal);
  const balance = useRollingNumber(realBalance);
  return (
    <header className="vt-dau-trang giu-toi z-20 shrink-0 border-b border-line/[0.08] bg-[#160f0c]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-1 px-1.5 sm:gap-3 sm:px-4">
        <button
          type="button"
          onClick={onBack}
          className="btn-ghost min-h-[44px] shrink-0 rounded-lg px-2 text-[15px] font-semibold text-tro hover:text-trung sm:px-2.5"
          aria-label={backLabel}
        >
          <Icon name="back" size={20} />
          <span className="hidden sm:inline">{backLabel}</span>
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate pt-px font-display text-[17px] font-bold leading-[1.32] text-trung sm:text-[22px]">{title}</h1>
          {meta && <div className="truncate text-[12px] leading-[1.35] text-tro sm:text-[13px]">{meta}</div>}
        </div>
        {phase && <span className="hidden sm:contents">{phase}</span>}
        <span
          key={gain ? `g${gain.key}` : 'bal'}
          className={`relative flex shrink-0 items-center rounded-full px-1.5 py-1 sm:px-2 ${gain ? 'vi-sang' : ''}`}
          aria-label={`Số dư ${formatGold(realBalance)} vàng`}
        >
          <span className="sm:hidden">
            <Gold value={balance} size="sm" short />
          </span>
          <span className="hidden sm:inline-flex">
            <Gold value={balance} />
          </span>
          {gain && (
            <span
              className="so-cong pointer-events-none absolute right-1 top-full mt-1 whitespace-nowrap rounded-full bg-[#2a1d18] px-2.5 py-0.5 font-display text-[17px] font-bold tabular text-[#f7d98e] shadow-[0_0_16px_rgba(216,166,72,0.55)]"
              role="status"
            >
              +{formatGold(gain.net)}
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={() => set({ sound: !sound })}
          className="btn-ghost h-10 w-10 shrink-0 rounded-full text-tro hover:text-trung sm:h-11 sm:w-11"
          aria-label={sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
          aria-pressed={sound}
        >
          <Icon name={sound ? 'sound' : 'mute'} />
        </button>
        <button
          type="button"
          onClick={() => setShowSettings(true)}
          className="btn-ghost h-10 w-10 shrink-0 rounded-full text-tro hover:text-trung sm:h-11 sm:w-11"
          aria-label="Cài đặt bàn chơi"
        >
          <Icon name="settings" />
        </button>
        {actions}
      </div>
      {showSettings && (
        <Dialog title="Cài đặt" onClose={() => setShowSettings(false)}>
          <TableSettingsBody extra={settings} />
        </Dialog>
      )}
    </header>
  );
}

/** Nội dung hộp Cài đặt dùng chung cho mọi bàn: âm thanh, chuyển động, giao diện, cộng mục riêng của bàn. */
export function TableSettingsBody({ extra }: { extra?: ReactNode }) {
  const s = useSettings();
  return (
    <div className="space-y-5">
      {extra && (
        <section aria-labelledby="cd-ban">
          <h3 id="cd-ban" className="mb-1 text-[14px] font-semibold text-tro">
            Bàn này
          </h3>
          <div className="space-y-3">{extra}</div>
        </section>
      )}
      <section aria-labelledby="cd-am">
        <h3 id="cd-am" className="mb-1 text-[14px] font-semibold text-tro">
          Âm thanh
        </h3>
        <Toggle label="Hiệu ứng âm thanh" hint="Tiếng chia bài, phỉnh, lắc xúc xắc, thắng thua." checked={s.sound} onChange={(v) => s.set({ sound: v })} />
        <label className={`block py-2 ${s.sound || s.music ? '' : 'opacity-50'}`}>
          <span className="flex items-center justify-between text-[15px] font-semibold text-trung">
            Âm lượng
            <span className="tabular text-tro">{s.volume}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={s.volume}
            disabled={!s.sound && !s.music}
            onChange={(e) => s.set({ volume: Number(e.target.value) })}
            onPointerUp={() => playSfx('chip')}
            onKeyUp={() => playSfx('chip')}
            className="range-vang mt-2 w-full"
            style={{ ['--pct' as string]: `${s.volume}%` }}
            aria-label="Âm lượng"
          />
        </label>
        <Toggle label="Nhạc nền nhẹ" checked={s.music} onChange={(v) => s.set({ music: v })} />
      </section>
      <section aria-labelledby="cd-hien">
        <h3 id="cd-hien" className="mb-1 text-[14px] font-semibold text-tro">
          Hiển thị
        </h3>
        <Toggle
          label="Giảm chuyển động"
          hint="Tắt bài bay, lắc bát, xu bay. Kết quả hiện ngay."
          checked={s.reducedMotion}
          onChange={(v) => s.set({ reducedMotion: v })}
        />
        <Toggle label="Bài 4 màu" hint="Rô xanh lá, chuồn xanh dương: dễ phân biệt chất hơn." checked={s.fourColor} onChange={(v) => s.set({ fourColor: v })} />
        <div className="pt-2">
          <p id="cd-giao-dien" className="mb-1.5 text-[15px] font-semibold text-trung">
            Giao diện sảnh
          </p>
          <Segmented
            label="Giao diện sảnh"
            value={s.theme}
            onChange={(v) => s.set({ theme: v })}
            options={[
              { value: 'dark', label: 'Tối' },
              { value: 'light', label: 'Sáng' },
              { value: 'system', label: 'Theo máy' },
            ]}
          />
        </div>
      </section>
    </div>
  );
}

/** Nhãn pha + đếm ngược; 3 giây cuối của pha đặt cược chuyển đỏ son và đập nhịp. */
export function PhasePill({ phase, sec, labels }: { phase: LivePhase; sec: number; labels: Record<LivePhase, string> }) {
  const urgent = phase === 'betting' && sec <= 3;
  const tone =
    phase === 'betting'
      ? urgent
        ? 'border-son-sang/60 bg-son/25 text-[#ffd9cf]'
        : 'border-ngoc/50 bg-ngoc/15 text-ngoc-sang'
      : 'border-line/15 bg-then-3 text-tro';
  return (
    <span
      className={`flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-[14px] font-semibold ${tone} ${urgent ? 'dong-ho-gap' : ''}`}
      role="timer"
      aria-live={urgent ? 'assertive' : 'off'}
    >
      <span className="hidden sm:inline">{labels[phase]}</span>
      <span className="font-display text-[18px] font-bold tabular">{sec}s</span>
    </span>
  );
}

/**
 * Đồng hồ tròn lớn đặt ngay trên bàn: vòng vàng rút dần theo giây, 5 giây cuối của pha
 * đặt cửa chuyển đỏ son và đập nhịp. Đổi pha thì vòng nạp đầy lại (key theo pha).
 */
export function CountdownRing({ phase, sec, total, labels }: { phase: LivePhase; sec: number; total: number; labels: Record<LivePhase, string> }) {
  const r = 42;
  const C = 2 * Math.PI * r;
  const frac = total > 0 ? Math.max(0, Math.min(1, sec / total)) : 0;
  const urgent = phase === 'betting' && sec <= 5;
  const color = phase !== 'betting' ? '#a8978a' : urgent ? '#e2553a' : '#d8a648';
  return (
    <div
      key={phase}
      role="timer"
      aria-label={`${labels[phase]}, còn ${sec} giây`}
      className={`relative grid shrink-0 place-items-center rounded-full bg-[#140d0b]/85 shadow-[0_8px_20px_rgba(0,0,0,0.45)] ${urgent && sec <= 3 ? 'dong-ho-gap' : ''}`}
      style={{
        width: 'clamp(62px, min(8vw, 9.5dvh), 92px)',
        height: 'clamp(62px, min(8vw, 9.5dvh), 92px)',
      }}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(242,233,218,0.1)" strokeWidth="7" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - frac)}
          style={{
            transition: 'stroke-dashoffset 1s linear, stroke 300ms ease',
          }}
        />
      </svg>
      <div className="relative text-center">
        <div
          className={`font-display font-bold leading-none tabular ${urgent ? 'text-[#ffd9cf]' : 'text-trung'}`}
          style={{ fontSize: 'clamp(22px, min(2.9vw, 3.4dvh), 32px)' }}
        >
          {sec}
        </div>
        <div className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-tro sm:text-[12px]">{labels[phase]}</div>
      </div>
    </div>
  );
}

/** Thanh thời gian mảnh của pha hiện tại (chạy tuyến tính, cập nhật mỗi giây). */
export function PhaseBar({ phase, sec, total }: { phase: LivePhase; sec: number; total: number }) {
  const pct = total > 0 ? Math.max(0, Math.min(1, sec / total)) : 0;
  const color = phase === 'betting' ? (sec <= 3 ? 'bg-son-sang' : 'bg-ngoc-sang') : 'bg-vang';
  return (
    <div className="h-1 w-full overflow-hidden bg-black/30" aria-hidden="true">
      <div className={`h-full origin-left ${color}`} style={{ scale: `${pct} 1`, transition: 'scale 1s linear' }} />
    </div>
  );
}

type Tone = 'son' | 'cham' | 'ngoc' | 'vang';
/** Màu mặt chữ và các lớp "dày" của chữ 3D theo từng bên. */
const TONE_3D: Record<Tone, { face: string; depth: string[]; glow: string }> = {
  son: {
    face: '#ffe1d8',
    depth: ['#f08a6f', '#d9624a', '#c24c35', '#a83b27', '#8c2e1d', '#6f2215'],
    glow: 'rgba(226,85,58,0.55)',
  },
  cham: {
    face: '#e6edff',
    depth: ['#9fb8f0', '#7d9fe3', '#6286d1', '#4a6fbd', '#3a5aa0', '#2b4682'],
    glow: 'rgba(109,143,216,0.55)',
  },
  ngoc: {
    face: '#e2f6ee',
    depth: ['#9ad8bf', '#7cc7a8', '#5fae8f', '#4a9578', '#387b62', '#28614c'],
    glow: 'rgba(79,174,138,0.55)',
  },
  vang: {
    face: '#fff6dc',
    depth: ['#f7d98e', '#e9bf63', '#d8a648', '#bf8c32', '#a37322', '#835b16'],
    glow: 'rgba(253,213,120,0.7)',
  },
};
const shadow3d = (t: Tone) =>
  [...TONE_3D[t].depth.map((c, i) => `0 ${i + 1}px 0 ${c}`), '0 10px 18px rgba(0,0,0,0.6)', `0 0 46px ${TONE_3D[t].glow}`].join(', ');

/**
 * Kết quả giữa màn hình bằng chữ 3D. Khi người chơi thắng: cả màn hình sáng vàng, tia sáng xoay,
 * xu rơi và dòng "+X vàng". Không chặn thao tác (pointer-events: none), tự tắt sau vài giây.
 */
export function ResultSpotlight({ title, detail, tone, net }: { title: string; detail?: string; tone: Tone; net: number | null }) {
  const reduce = usePrefersReducedMotion();
  const win = !!net && net > 0;
  const dur = win ? 3600 : 2300;
  const [on, setOn] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setOn(false), dur);
    return () => clearTimeout(t);
  }, [dur]);
  if (!on || typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="ket-qua-noi pointer-events-none fixed inset-0 z-[60] grid place-items-center overflow-hidden"
      style={{ ['--kq-dai' as string]: `${dur}ms` }}
      aria-hidden="true"
    >
      {win && <div className="man-sang absolute inset-0" />}
      {win && !reduce && <div className="tia-sang" />}
      {win &&
        !reduce &&
        Array.from({ length: 22 }).map((_, i) => (
          <span
            key={i}
            className="xu-mua"
            style={{
              left: `${(i * 37) % 100}%`,
              animationDelay: `${(i % 7) * 120 + Math.floor(i / 7) * 260}ms`,
              ['--xx' as string]: `${((i * 13) % 9) * 8 - 32}px`,
              ['--xr' as string]: `${360 + ((i * 47) % 360)}deg`,
            }}
          >
            <CoinMark size={22 + (i % 3) * 6} />
          </span>
        ))}
      <div className="relative rounded-[48px] bg-[radial-gradient(closest-side,rgba(20,13,11,0.72),rgba(20,13,11,0.35)_70%,transparent)] px-[8vw] py-10 text-center">
        <div
          className="chu-3d font-display font-bold leading-[1.05]"
          style={{
            fontSize: 'clamp(64px, 12vw, 150px)',
            color: TONE_3D[tone].face,
            textShadow: shadow3d(tone),
          }}
        >
          {title}
        </div>
        {detail && <div className="mt-3 text-[clamp(18px,2.4vw,28px)] font-semibold text-[#f2e9da] [text-shadow:0_2px_8px_rgba(0,0,0,0.8)]">{detail}</div>}
        {win && (
          <div
            className="chu-3d chu-3d-tre mt-5 font-display font-bold leading-none tabular"
            style={{
              fontSize: 'clamp(34px, 5.4vw, 64px)',
              color: TONE_3D.vang.face,
              textShadow: shadow3d('vang'),
            }}
          >
            Bạn thắng +{formatGold(net)}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Xu vàng bay lên + số vàng nổi: một khoảnh khắc ngắn khi thắng. */
export function WinBurst({ net }: { net: number }) {
  const reduce = usePrefersReducedMotion();
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-full flex justify-center" aria-hidden="true">
      <div className="relative h-24 w-40">
        {!reduce &&
          Array.from({ length: 9 }).map((_, i) => (
            <span
              key={i}
              className="xu-bay"
              style={{
                left: `${10 + i * 9}%`,
                animationDelay: `${i * 55}ms`,
                ['--dx' as string]: `${(i - 4) * 7}px`,
              }}
            >
              <CoinMark size={18} />
            </span>
          ))}
        <span className="so-noi absolute inset-x-0 bottom-6 text-center font-display text-[26px] font-bold text-vang drop-shadow">+{formatGold(net)}</span>
      </div>
    </div>
  );
}

/** Khung "Gợi ý": chỉ thông tin thật (lợi thế nhà cái, thống kê đã xảy ra), không đoán ván sau. */
export function HonestTips({
  facts,
  streak,
  edges,
  note,
}: {
  facts: { label: string; value: ReactNode }[];
  streak?: string | null;
  edges: { label: string; edge: number; best?: boolean }[];
  note: string;
}) {
  return (
    <div className="space-y-5 text-[14px]">
      <section>
        <h3 className="mb-2 font-semibold text-trung">Cầu này đã ra</h3>
        <dl className="grid grid-cols-3 gap-2">
          {facts.map((f) => (
            <div key={f.label} className="rounded-xl bg-then px-3 py-2">
              <dt className="text-[13px] text-tro">{f.label}</dt>
              <dd className="font-display text-[22px] font-bold tabular text-trung">{f.value}</dd>
            </div>
          ))}
        </dl>
        {streak && <p className="mt-2 leading-relaxed text-tro">{streak} Kết quả trước không làm thay đổi xác suất ván sau.</p>}
      </section>
      <section>
        <h3 className="mb-2 font-semibold text-trung">Cửa nào ít thiệt nhất?</h3>
        <ul className="space-y-1">
          {edges.map((e) => (
            <li key={e.label} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5">
              <span className={e.best ? 'font-semibold text-trung' : 'text-tro'}>
                {e.label}
                {e.best && <span className="ml-2 text-[12px] font-medium text-ngoc-sang">ít thiệt nhất</span>}
              </span>
              <span className={`tabular ${e.best ? 'font-semibold text-trung' : 'text-tro'}`}>{(e.edge * 100).toFixed(2).replace('.', ',')}%</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] leading-relaxed text-tro">Con số là phần trung bình nhà cái giữ lại trên mỗi 100 vàng đặt, tính trên rất nhiều ván.</p>
      </section>
      <p className="rounded-xl border border-line/10 px-3 py-2.5 leading-relaxed text-tro">{note}</p>
    </div>
  );
}
