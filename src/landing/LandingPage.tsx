import { motion } from 'framer-motion';
import { useAuth } from '../auth/authStore';
import { parseCard } from '../engine/cards';
import { APP_BRAND, DAILY_GRANT_CAP, VIP_TIERS } from '../shared/vip';
import { useApp } from '../store/appStore';
import { useSettings } from '../store/settingsStore';
import { Avatar } from '../ui/components/Avatar';
import { CardFace } from '../ui/components/Card';
import { DISCLAIMER } from '../ui/components/Dialog';
import { formatGold } from '../ui/format';
import { useWallet } from '../wallet/walletStore';

/**
 * Trang Landing Page thương hiệu "Chơi đánh bài cùng Hữu Luân":
 * Cuộn mượt giới thiệu 3 trò chơi, Huấn luyện viên AI, Hệ thống VIP 7 bậc và Ưu đãi 5M/ngày.
 */
export function LandingPage() {
  const go = useApp((s) => s.go);
  const user = useAuth((s) => s.user);
  const openAuth = useAuth((s) => s.openAuth);
  const wallet = useWallet();
  const reduced = useSettings((s) => s.reducedMotion);

  const revealProps = reduced
    ? {}
    : {
        initial: { opacity: 0, y: 24 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.2 },
        transition: { duration: 0.45 },
      };

  return (
    <div className="h-full overflow-y-auto bg-[#071510] text-white scroll-thin">
      {/* Thanh điều hướng cố định */}
      <header className="sticky top-0 z-30 border-b border-amber-300/20 bg-[#06130e]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <img src="./icon.svg" alt="" className="h-9 w-9" />
            <div className="leading-tight">
              <div className="text-base font-extrabold text-amber-300 sm:text-lg">{APP_BRAND}</div>
              <div className="text-[11px] text-emerald-200/75">Đấu trường bài &amp; xúc xắc ảo · Huấn luyện viên AI</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => go('profile')}
                  className="flex min-h-[40px] items-center gap-2 rounded-full border border-amber-300/40 bg-black/45 px-2.5 py-1 text-xs font-bold hover:bg-black/70"
                >
                  <span className="h-7 w-7 overflow-hidden rounded-full ring-2" style={{ ['--tw-ring-color' as string]: user.vipRing }}>
                    {user.avatarImage ? <img src={user.avatarImage} alt="" className="h-full w-full object-cover" /> : <Avatar variant={user.avatarVariant} human />}
                  </span>
                  <span className="hidden sm:inline">{user.displayName}</span>
                  <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-200">VIP {user.vipLevel}</span>
                </button>
                <button type="button" onClick={() => go('lobby')} className="btn-primary min-h-[40px] rounded-full px-4 text-sm font-extrabold">
                  Vào Sảnh →
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => openAuth('login')} className="btn-secondary min-h-[40px] rounded-full px-3.5 text-xs font-bold sm:text-sm">
                  Đăng nhập
                </button>
                <button type="button" onClick={() => openAuth('register')} className="btn-primary min-h-[40px] rounded-full px-4 text-xs font-extrabold sm:text-sm">
                  Đăng ký miễn phí
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-amber-300/15 bg-[radial-gradient(ellipse_at_top,#156b46_0%,#0b3222_45%,#071510_100%)]">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-[1.15fr_0.85fr] md:py-16">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/35 bg-black/35 px-3 py-1 text-xs font-bold text-amber-200">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Giải trí 100% vàng ảo · Không tiền thật · Chơi ngay trên web
            </div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              {APP_BRAND}
              <span className="mt-1 block text-amber-300">Chơi thông minh, học chiến thuật, đấu cùng bạn bè</span>
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-emerald-50/85 sm:text-base">
              Trải nghiệm trọn bộ <b>Tiến Lên Miền Nam</b> (chơi Online tạo phòng mã 6 ký tự hoặc luyện với HLV AI), <b>Baccarat Live</b> nhiều bàn chung cầu 50 ván với đủ 5 bảng cầu, và <b>Tài Xỉu Xúc Xắc 3D</b> kéo mở bát trực quan.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button type="button" onClick={() => go('lobby')} className="btn-primary min-h-[50px] rounded-2xl px-6 text-base font-extrabold shadow-xl">
                Vào Sảnh Chơi Ngay
              </button>
              {!user && (
                <button type="button" onClick={() => openAuth('register')} className="btn-secondary min-h-[50px] rounded-2xl px-5 text-sm font-bold">
                  Đăng ký (+1.000.000 vàng ảo)
                </button>
              )}
              <button type="button" onClick={() => go('lessons')} className="btn-secondary min-h-[50px] rounded-2xl px-5 text-sm font-bold">
                Học Tiến Lên từ cơ bản
              </button>
            </div>
            <div className="flex flex-wrap gap-5 pt-2 text-xs text-slate-300">
              <span>Ví hiện tại: <b className="text-amber-300">{formatGold(user ? user.balance : wallet.balance)} vàng</b></span>
              <span>Hạn mức ưu đãi: <b className="text-emerald-300">tối đa {formatGold(DAILY_GRANT_CAP)}/ngày</b></span>
              <span>Chu kỳ bàn Live: <b className="text-sky-300">15s cược → 20s tự mở</b></span>
            </div>
          </div>

          {/* Minh hoạ lá bài 3D nổi */}
          <div className="relative mx-auto flex h-64 w-full max-w-sm items-center justify-center sm:h-72">
            <div className="absolute inset-4 rounded-full bg-amber-400/15 blur-3xl" />
            {(['3S', 'AH', '2D', '2H'] as const).map((code, idx) => (
              <motion.div
                key={code}
                initial={reduced ? undefined : { y: 20, opacity: 0, rotate: (idx - 1.5) * 14 }}
                animate={reduced ? { rotate: (idx - 1.5) * 12 } : { y: [0, -8, 0], opacity: 1, rotate: (idx - 1.5) * 12 }}
                transition={reduced ? undefined : { y: { repeat: Infinity, duration: 3.4 + idx * 0.35, ease: 'easeInOut' }, opacity: { duration: 0.4, delay: idx * 0.08 } }}
                className="absolute h-44 w-32 drop-shadow-2xl sm:h-48 sm:w-36"
                style={{ left: `${10 + idx * 17}%` }}
              >
                <CardFace card={parseCard(code)} highlight={code === '2H'} />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 Trò chơi chính */}
      <motion.section {...revealProps} className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold text-amber-300 sm:text-3xl">Ba đấu trường đặc sắc dùng chung một ví</h2>
            <p className="mt-1 text-sm text-slate-300">Chọn chơi với máy để học, tạo phòng đánh Tiến Lên cùng bạn bè, hoặc vào bàn Live đồng bộ cầu.</p>
          </div>
          <button type="button" onClick={() => go('lobby')} className="btn-secondary min-h-[40px] rounded-xl px-4 text-xs font-bold">
            Mở Sảnh đầy đủ →
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col rounded-3xl border border-emerald-400/30 bg-gradient-to-b from-emerald-950/70 to-black/50 p-5">
            <div className="mb-2 text-xs font-bold text-emerald-300">Chiến thuật · Chơi với bạn &amp; AI</div>
            <h3 className="text-xl font-extrabold text-white">Tiến Lên Miền Nam</h3>
            <p className="mt-2 flex-1 text-sm text-slate-300">
              Đủ 4 cấp máy (Tập sự → Cao thủ Monte Carlo), tạo phòng mã 6 ký tự chơi Online cùng bạn bè, kèm Huấn luyện viên chấm nước đi, 10 bài học và 16 thế bài tàn cuộc.
            </p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => go('tienlen-rooms')} className="btn-primary min-h-[42px] flex-1 rounded-xl text-sm font-extrabold">
                Vào phòng chơi
              </button>
              <button type="button" onClick={() => go('lessons')} className="btn-secondary min-h-[42px] rounded-xl px-3 text-xs font-bold">
                Bài học
              </button>
            </div>
          </div>

          <div className="flex flex-col rounded-3xl border border-rose-400/30 bg-gradient-to-b from-rose-950/60 to-black/50 p-5">
            <div className="mb-2 text-xs font-bold text-rose-300">Đồng bộ 50 ván · 5 Bảng cầu</div>
            <h3 className="text-xl font-extrabold text-white">Baccarat Live</h3>
            <p className="mt-2 flex-1 text-sm text-slate-300">
              4 bàn mở song song (Có hoa hồng &amp; Không hoa hồng), mọi người chơi cùng một cầu 50 ván với chu kỳ 15s đặt cược → 20s tự lật/nặn bài, cộng chế độ Bàn Học Tập riêng.
            </p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => go('baccarat-rooms')} className="btn-primary min-h-[42px] flex-1 rounded-xl text-sm font-extrabold">
                Chọn bàn Baccarat
              </button>
            </div>
          </div>

          <div className="flex flex-col rounded-3xl border border-amber-400/30 bg-gradient-to-b from-amber-950/55 to-black/50 p-5">
            <div className="mb-2 text-xs font-bold text-amber-300">Xúc xắc 3D · Nặn bát 20 giây</div>
            <h3 className="text-xl font-extrabold text-white">Tài Xỉu Xúc Xắc 3D</h3>
            <p className="mt-2 flex-1 text-sm text-slate-300">
              Hiệu ứng lắc bát xúc xắc 3D trực quan, kéo nắp bát mở từng viên trong 20 giây (hoặc hết giờ tự mở), khay chip 5K → 500K &amp; Tất tay, cầu Tài/Xỉu cập nhật liên tục.
            </p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => go('taixiu-rooms')} className="btn-primary min-h-[42px] flex-1 rounded-xl text-sm font-extrabold">
                Mở bát Tài Xỉu
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Hệ thống VIP 7 bậc & Ưu đãi hằng ngày */}
      <motion.section {...revealProps} className="border-y border-white/10 bg-black/30 py-12">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-extrabold text-amber-300 sm:text-3xl">Thang cấp VIP 7 bậc &amp; Ưu đãi 5.000.000 điểm/ngày</h2>
              <p className="mt-1 text-sm text-slate-300">
                Thăng hạng minh bạch từ thành tích chơi Tiến Lên và hoàn thành bài học/thế bài. Trần cấp điểm miễn phí tối đa 5.000.000 điểm/ngày theo giờ Việt Nam.
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => go('rewards')} className="btn-primary min-h-[40px] rounded-xl px-4 text-xs font-extrabold">
                Nhận ưu đãi hôm nay
              </button>
              <button type="button" onClick={() => go('leaderboard')} className="btn-secondary min-h-[40px] rounded-xl px-4 text-xs font-bold">
                Bảng Xếp Hạng
              </button>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {VIP_TIERS.map((tier) => (
              <div key={tier.level} className={`rounded-2xl border p-3.5 ${tier.badgeBg}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-extrabold ${tier.badgeText}`}>{tier.name}</span>
                  <span className="text-[11px] font-bold text-white/75">{formatGold(tier.minPoints)}+ điểm</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-200/85">{tier.perk}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* Footer CTA */}
      <section className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h2 className="text-2xl font-extrabold text-white sm:text-3xl">Sẵn sàng vào bàn cùng Hữu Luân?</h2>
        <p className="mt-2 text-sm text-slate-300">Đăng ký trong 10 giây để lưu hồ sơ, đổi avatar, nhận điểm danh mỗi ngày và so tài trên bảng xếp hạng.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => go('lobby')} className="btn-primary min-h-[48px] rounded-2xl px-7 text-base font-extrabold">
            Vào Sảnh Game Ngay
          </button>
          <button type="button" onClick={() => go('puzzles')} className="btn-secondary min-h-[48px] rounded-2xl px-5 text-sm font-bold">
            Thử sức 16 Thế bài tàn cuộc
          </button>
        </div>
        <footer className="mt-8 text-xs text-white/55">{DISCLAIMER}</footer>
      </section>
    </div>
  );
}
