import { motion, useReducedMotion } from 'framer-motion';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/authStore';
import { LESSONS } from '../coach/lessons/lessons';
import puzzlesData from '../coach/puzzles/puzzles.json';
import { parseCard } from '../engine/cards';
import { useApp } from '../store/appStore';
import { Dice3D } from '../taixiu/ui/Dice3D';
import { Avatar } from '../ui/components/Avatar';
import { CardFace } from '../ui/components/Card';
import { DISCLAIMER } from '../ui/components/Dialog';
import { formatGold } from '../ui/format';
import { Seal, ThemeToggle } from '../ui/kit/AppShell';
import { Icon } from '../ui/kit/Icon';
import { CountUp, Magnetic, useHideOnScroll } from '../ui/kit/motion';
import { usePrefersReducedMotion } from '../ui/kit/preferences';
import { WALLET_CONFIG } from '../wallet/wallet.config';

/** Bọc khối hiện dần khi cuộn: tận dụng CSS scroll-driven .reveal + fallback IntersectionObserver cho mọi trình duyệt. */
function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = usePrefersReducedMotion();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (reduce) {
      setShown(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduce]);

  return (
    <div
      ref={ref}
      className={className}
      style={
        reduce
          ? undefined
          : {
              opacity: shown ? 1 : 0,
              transform: shown ? 'translateY(0)' : 'translateY(22px)',
              transition: `opacity 560ms var(--ease-ra) ${delay}ms, transform 640ms var(--ease-lo-xo) ${delay}ms`,
            }
      }
    >
      {children}
    </div>
  );
}

/** Khoảnh khắc đặc trưng nhất của Tiến Lên: tứ quý chặt heo. */
function ChopScene() {
  const reduce = useReducedMotion();
  const quads = ['7S', '7C', '7D', '7H'];
  return (
    <div className="tray khay-van relative aspect-[16/11] w-full overflow-hidden">
      <div className="absolute inset-0 grid place-items-center">
        <div className="relative h-[46%] w-[72%]">
          {/* Heo bị chặt nằm dưới */}
          <div className="absolute left-[4%] top-[-14%] h-full w-[27%] -rotate-12 opacity-90 drop-shadow-[0_8px_14px_rgba(0,0,0,0.5)]">
            <CardFace card={parseCard('2H')} />
          </div>
          {quads.map((c, i) => (
            <motion.div
              key={c}
              className="absolute top-0 h-full w-[27%] drop-shadow-[0_10px_16px_rgba(0,0,0,0.55)]"
              style={{ left: `${20 + i * 14}%`, rotate: (i - 1.5) * 4 }}
              initial={reduce ? false : { y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.25 + i * 0.09, type: 'spring', stiffness: 260, damping: 24 }}
            >
              <CardFace card={parseCard(c)} />
            </motion.div>
          ))}
          <motion.div
            className="absolute -right-[4%] -top-[28%] rotate-[-8deg] rounded-md border-[3px] border-son-sang bg-[#26100c]/90 px-3 py-1 font-display text-[clamp(24px,4vw,42px)] font-extrabold leading-none text-son-sang shadow-lg"
            initial={reduce ? false : { scale: 1.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.72, type: 'spring', stiffness: 420, damping: 18 }}
            aria-hidden="true"
          >
            Chặt!
          </motion.div>
        </div>
      </div>
      <p className="absolute inset-x-3 bottom-3.5 text-center text-[13px] leading-snug text-trung/80 sm:text-sm">
        Tứ quý 7 chặt heo cơ — Huấn luyện viên phân tích giúp bạn lúc nào nên giữ, lúc nào nên chặt.
      </p>
    </div>
  );
}

const STEPS = [
  {
    no: '01',
    title: 'Chọn bàn và mang vàng ảo vào chơi',
    body: 'Tạo tài khoản nhận sẵn 1.000.000 vàng ảo, hoặc chơi thử ngay không cần đăng nhập. Khi rời bàn, vàng tự trả về ví và hiện bảng tổng kết lãi lỗ.',
  },
  {
    no: '02',
    title: 'Thao tác thật tay trên từng lá bài và nắp bát',
    body: 'Ném phỉnh bay vòng cung vào giữa ô cược, tự kéo nặn từng lá Baccarat hay kéo nắp bát men ngọc Tài Xỉu, hoặc đánh Tiến Lên theo chiều ngược kim đồng hồ.',
  },
  {
    no: '03',
    title: 'Xem lại ván, đọc bảng cầu minh bạch',
    body: 'Mọi ván Tiến Lên có thể xem lại từng nước đi. Bàn Baccarat và Tài Xỉu chỉ cung cấp thống kê thật và lợi thế nhà cái — tuyệt đối không dự đoán cầu.',
  },
] as const;

const FAQS = [
  {
    q: 'Vàng ảo trong Sảnh Bài Việt có quy đổi ra tiền thật không?',
    a: 'Không. Toàn bộ ứng dụng chỉ dùng vàng ảo cho mục đích giải trí sau giờ học — không nạp tiền, không rút tiền, không đổi thưởng và không gắn quảng cáo cá cược.',
  },
  {
    q: 'Máy AI Tiến Lên có nhìn trộm bài của mình không?',
    a: 'Không bao giờ. Cả 4 cấp máy (Tập sự, Trung bình, Khó, Cao thủ) lẫn Huấn luyện viên chỉ nhận đúng PlayerView gồm lá bài của chính nó và các lá đã đánh trên bàn. Điều này được kiểm chứng bằng unit test tự động.',
  },
  {
    q: 'Mục Gợi ý ở Baccarat và Tài Xỉu có soi cầu hay đoán ván sau không?',
    a: 'Không. Mỗi ván bài và mỗi lần lắc xúc xắc đều độc lập. Mục Gợi ý chỉ hiển thị số liệu thật: lợi thế nhà cái của từng cửa, thống kê đã xảy ra trong shoe hiện tại và giải thích luật rút lá.',
  },
  {
    q: 'Nếu lỡ đóng tab hoặc mất mạng khi đang chơi thì có bị mất vàng không?',
    a: 'Không. Phiên chơi và số vàng trên bàn được lưu đồng bộ. Khi quay lại Sảnh, bạn có thể bấm Quay lại bàn đang dở hoặc Rời bàn để thu hồi toàn bộ số vàng hợp lệ về ví.',
  },
  {
    q: 'Làm sao rủ bạn bè vào chơi Tiến Lên chung bàn?',
    a: 'Vào Sảnh → Phòng với bạn bè → bấm Tạo phòng để lấy mã 6 ký tự và gửi cho bạn. Có thể thêm máy AI lấp ghế trống để chơi đủ 4 người ngay.',
  },
] as const;

export function LandingPage() {
  const go = useApp((s) => s.go);
  const user = useAuth((a) => a.user);
  const openAuth = useAuth((a) => a.openAuth);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const hiddenHeader = useHideOnScroll(scrollerRef, 80);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);

  // Fallback tiến độ đọc cho trình duyệt chưa hỗ trợ CSS scroll-timeline
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => {
      const max = el.scrollHeight - el.clientHeight;
      setScrollPct(max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0);
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const jumpTo = (id: string) => {
    setMenuOpen(false);
    const target = document.getElementById(id);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div ref={scrollerRef} className="vung-cuon relative h-[100dvh] overflow-y-auto bg-then text-trung scroll-thin">
      {/* Thanh tiến độ đọc trên cùng */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-transparent" aria-hidden="true">
        <div
          className="h-full origin-left bg-[linear-gradient(90deg,var(--vang),var(--son-sang))]"
          style={{ transform: `scaleX(${scrollPct})` }}
        />
      </div>

      {/* Header tự ẩn khi cuộn xuống + menu điện thoại */}
      <header
        className={`vt-dau-trang sticky top-0 z-40 border-b border-line/[0.08] bg-then/90 backdrop-blur-md transition-transform duration-300 ${
          hiddenHeader && !menuOpen ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2.5 px-3 sm:px-4">
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              scrollerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex min-h-[44px] min-w-0 items-center gap-2 rounded-lg sm:gap-2.5"
          >
            <span className="shrink-0">
              <Seal />
            </span>
            <span className="truncate font-display text-[16px] font-bold leading-none text-trung sm:text-[20px]">Sảnh Bài Việt</span>
          </a>

          <nav className="ml-6 hidden items-center gap-1 md:flex" aria-label="Mục trên trang giới thiệu">
            <button type="button" onClick={() => jumpTo('sec-games')} className="btn-ghost min-h-[44px] rounded-lg px-3 text-[14px] font-semibold text-tro hover:text-trung">
              Ba bàn chơi
            </button>
            <button type="button" onClick={() => jumpTo('sec-flow')} className="btn-ghost min-h-[44px] rounded-lg px-3 text-[14px] font-semibold text-tro hover:text-trung">
              Trải nghiệm
            </button>
            <button type="button" onClick={() => jumpTo('sec-faq')} className="btn-ghost min-h-[44px] rounded-lg px-3 text-[14px] font-semibold text-tro hover:text-trung">
              Hỏi đáp
            </button>
          </nav>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            {user ? (
              <button type="button" onClick={() => go('profile')} className="hidden min-h-[44px] items-center gap-2 rounded-full pl-1 pr-3 hover:bg-line/5 sm:flex">
                <span className="h-9 w-9 overflow-hidden rounded-full">
                  {user.avatarImage ? <img src={user.avatarImage} alt="" className="h-full w-full object-cover" /> : <Avatar variant={user.avatarVariant} human />}
                </span>
                <span className="max-w-[9rem] truncate text-sm font-semibold">{user.displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="btn-ghost !hidden min-h-[44px] whitespace-nowrap rounded-full px-3.5 text-[14px] font-semibold sm:!inline-flex"
              >
                Đăng nhập
              </button>
            )}
            <button type="button" onClick={() => go('lobby')} className="btn-primary min-h-[44px] whitespace-nowrap rounded-full px-4 text-[14px] font-bold sm:px-5 sm:text-[15px]">
              Vào sảnh
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="btn-ghost grid h-11 w-11 place-items-center rounded-full text-tro hover:text-trung md:!hidden"
              aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={menuOpen}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
            </button>
          </div>
        </div>

        {/* Menu điện thoại */}
        {menuOpen && (
          <nav className="border-t border-line/[0.08] bg-then-2 px-4 py-3 md:hidden" aria-label="Menu di động">
            <div className="flex flex-col gap-1">
              <button type="button" onClick={() => jumpTo('sec-games')} className="btn-ghost min-h-[46px] justify-start rounded-xl px-3 text-[15px] font-semibold">
                Ba bàn chơi
              </button>
              <button type="button" onClick={() => jumpTo('sec-flow')} className="btn-ghost min-h-[46px] justify-start rounded-xl px-3 text-[15px] font-semibold">
                Trải nghiệm chơi & học
              </button>
              <button type="button" onClick={() => jumpTo('sec-faq')} className="btn-ghost min-h-[46px] justify-start rounded-xl px-3 text-[15px] font-semibold">
                Câu hỏi thường gặp
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    openAuth('login');
                  }}
                  className="btn-secondary mt-1 min-h-[46px] rounded-xl text-[15px] font-semibold"
                >
                  Đăng nhập / Tạo tài khoản
                </button>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-3.5 sm:px-4">
        {/* Hero gọn, không để khoảng trống lớn — đẩy luôn Ba bàn chơi lên ngay màn hình đầu */}
        <section className="grid items-center gap-6 pb-8 pt-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10 lg:pb-10 lg:pt-8">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-vang/35 bg-vang/10 px-3.5 py-1 text-[13px] font-semibold text-vang">
              <Icon name="cards" size={16} />
              Vàng ảo giải trí · Không nạp rút
            </p>
            <h1 className="mt-3.5 pt-0.5 font-display text-[clamp(38px,5.6vw,68px)] font-extrabold leading-[1.08] text-trung [text-wrap:balance]">
              Xả hơi sau giờ học
            </h1>
            <p className="mt-3.5 max-w-[34rem] text-[15px] leading-relaxed text-trung/80 sm:text-[16px]">
              Đánh Tiến Lên ngược chiều kim đồng hồ với máy biết tính toán, mở phòng 6 ký tự cùng bạn bè, hoặc thử Baccarat nặn bài và Tài Xỉu 3D. Mọi ván đều dùng vàng ảo.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Magnetic>
                <button type="button" onClick={() => go('lobby')} className="btn-primary min-h-[50px] rounded-xl px-6 text-[16px] font-bold">
                  Vào sảnh chơi ngay
                </button>
              </Magnetic>
              {!user && (
                <button type="button" onClick={() => openAuth('register')} className="btn-secondary min-h-[50px] rounded-xl px-5 text-[15px] font-semibold">
                  Tạo tài khoản
                </button>
              )}
            </div>
            <p className="mt-3 text-[13px] text-tro">
              Tài khoản mới nhận sẵn <b className="tabular text-trung">{formatGold(WALLET_CONFIG.initialBalance)}</b> vàng ảo và lưu tiến độ trên mọi thiết bị.
            </p>
          </div>
          <div className="mx-auto w-full max-w-[460px] lg:max-w-none">
            <ChopScene />
          </div>
        </section>

        {/* Bento: Ba bàn chơi — đặt ngay đầu trang nối liền dưới Hero */}
        <section id="sec-games" className="scroll-mt-20 border-t border-line/[0.08] py-8 sm:py-10" aria-labelledby="games-h">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wider text-vang">Ba bàn chơi</p>
              <h2 id="games-h" className="mt-0.5 pt-0.5 font-display text-[clamp(26px,3.8vw,38px)] font-bold leading-[1.15] text-trung [text-wrap:balance]">
                Một ví vàng ảo, ba nhịp giải trí khác nhau
              </h2>
            </div>
            <button type="button" onClick={() => go('lobby')} className="btn-ghost min-h-[44px] rounded-xl px-3 text-[15px] font-semibold text-vang">
              Mở sảnh chơi
              <Icon name="chevronRight" size={18} />
            </button>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            {/* Bento 1: Tiến Lên (lớn) */}
            <article className="tray khay-van flex h-full min-h-[300px] flex-col justify-between p-5 sm:p-7 lg:col-span-7">
              <div className="relative h-28 w-[min(100%,260px)] sm:h-36">
                {['3S', '7H', 'QD', 'AH', '2H'].map((c, i) => (
                  <div
                    key={c}
                    className="absolute bottom-0 aspect-[5/7] h-[88%] drop-shadow-[0_10px_14px_rgba(0,0,0,0.5)]"
                    style={{ left: `${2 + i * 16}%`, transform: `rotate(${(i - 2) * 8}deg)`, transformOrigin: '50% 120%' }}
                  >
                    <CardFace card={parseCard(c)} />
                  </div>
                ))}
              </div>
              <div className="mt-5">
                <h3 className="font-display text-[30px] font-extrabold leading-tight text-trung sm:text-[36px]">Tiến Lên Miền Nam</h3>
                <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-trung/80 sm:text-[15px]">
                  Đánh ngược chiều kim đồng hồ, đủ chặt heo, chặt chồng, tới trắng, thối, cóng. Đấu 4 cấp máy AI hoặc tạo phòng 6 ký tự chơi cùng bạn bè.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button type="button" onClick={() => go('tienlen-rooms')} className="btn-primary min-h-[46px] rounded-xl px-5 text-[15px] font-bold">
                    Chọn bàn Tiến Lên
                  </button>
                  <button type="button" onClick={() => go('lessons')} className="btn-secondary min-h-[46px] rounded-xl px-4 text-[14px] font-semibold">
                    {LESSONS.length} bài học
                  </button>
                  <button type="button" onClick={() => go('puzzles')} className="btn-ghost min-h-[46px] rounded-xl px-4 text-[14px] font-semibold text-trung/85">
                    {puzzlesData.length} thế bài
                  </button>
                </div>
              </div>
            </article>

            <div className="grid gap-4 lg:col-span-5">
              {/* Bento 2: Baccarat */}
              <article className="surface flex h-full items-center gap-4 p-5">
                <div className="relative h-24 w-24 shrink-0">
                  <div className="absolute left-0 top-1 aspect-[5/7] h-[88%] -rotate-6 drop-shadow-md">
                    <CardFace card={parseCard('9H')} />
                  </div>
                  <div className="absolute left-7 top-2.5 aspect-[5/7] h-[88%] rotate-6 drop-shadow-md">
                    <CardFace card={parseCard('KS')} />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-[25px] font-bold leading-tight text-trung">Baccarat</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-tro">
                    Bốn bàn chung 50 ván/cầu, tự kéo nặn từng lá hoặc mở tự động. Đủ 5 bảng cầu & giải thích luật rút lá.
                  </p>
                  <button type="button" onClick={() => go('baccarat-rooms')} className="btn-secondary mt-3.5 min-h-[44px] rounded-xl px-4 text-[14px] font-semibold">
                    Chọn bàn Baccarat
                  </button>
                </div>
              </article>

              {/* Bento 3: Tài Xỉu */}
              <article className="surface flex h-full items-center gap-4 p-5">
                <div className="flex h-24 w-24 shrink-0 flex-wrap content-center items-center justify-center gap-1.5">
                  <Dice3D value={6} size={34} />
                  <Dice3D value={4} size={34} tilt={-8} />
                  <Dice3D value={5} size={34} tilt={7} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-[25px] font-bold leading-tight text-trung">Tài Xỉu 3D</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-tro">
                    Ba viên xúc xắc lắc trong bát gốm men ngọc. Kéo nắp bát tự mở kết quả, kèm biểu đồ tổng điểm và từng viên.
                  </p>
                  <button type="button" onClick={() => go('taixiu-rooms')} className="btn-secondary mt-3.5 min-h-[44px] rounded-xl px-4 text-[14px] font-semibold">
                    Chọn bàn Tài Xỉu
                  </button>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Đếm số nổi bật */}
        <Reveal>
          <section aria-label="Điểm nổi bật" className="grid grid-cols-2 gap-3 border-t border-line/[0.08] py-8 sm:grid-cols-4 sm:gap-4">
            <div className="surface p-4 text-center sm:p-5">
              <div className="font-display text-[32px] font-extrabold leading-tight text-vang sm:text-[40px]">
                <CountUp value={WALLET_CONFIG.initialBalance} gold />
              </div>
              <div className="mt-1 text-[13px] text-tro sm:text-[14px]">Vàng ảo khởi đầu</div>
            </div>
            <div className="surface p-4 text-center sm:p-5">
              <div className="font-display text-[32px] font-extrabold leading-tight text-trung sm:text-[40px]">
                <CountUp value={3} />
              </div>
              <div className="mt-1 text-[13px] text-tro sm:text-[14px]">Trò chơi chung một ví</div>
            </div>
            <div className="surface p-4 text-center sm:p-5">
              <div className="font-display text-[32px] font-extrabold leading-tight text-trung sm:text-[40px]">
                <CountUp value={4} />
              </div>
              <div className="mt-1 text-[13px] text-tro sm:text-[14px]">Cấp độ máy AI</div>
            </div>
            <div className="surface p-4 text-center sm:p-5">
              <div className="font-display text-[32px] font-extrabold leading-tight text-ngoc-sang sm:text-[40px]">
                <CountUp value={LESSONS.length + puzzlesData.length} />
              </div>
              <div className="mt-1 text-[13px] text-tro sm:text-[14px]">Bài học & thế bài</div>
            </div>
          </section>
        </Reveal>

        {/* Scrollytelling: Trải nghiệm */}
        <section id="sec-flow" className="scroll-mt-20 border-t border-line/[0.08] py-14 sm:py-16" aria-labelledby="flow-h">
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div className="lg:sticky lg:top-24">
              <Reveal>
                <p className="text-[13px] font-semibold uppercase tracking-wider text-vang">Nhịp chơi chỉn chu</p>
                <h2 id="flow-h" className="mt-1 pt-0.5 font-display text-[clamp(30px,4.5vw,44px)] font-bold leading-[1.15] text-trung [text-wrap:balance]">
                  Rõ luật, thật tay, không đánh đố
                </h2>
                <p className="mt-4 text-[15px] leading-relaxed text-tro">
                  Từ lúc đặt phỉnh, chia lá, kéo nắp bát cho đến khi xem lại nước đi — mọi chi tiết đều hướng đến trải nghiệm thư giãn mượt mà trên cả điện thoại lẫn máy tính.
                </p>
              </Reveal>
            </div>

            <ol className="space-y-4">
              {STEPS.map((s, idx) => (
                <Reveal key={s.no} delay={idx * 80}>
                  <li className="surface p-5 sm:p-6">
                    <span className="font-display text-[14px] font-bold tracking-widest text-vang">{s.no}</span>
                    <h3 className="mt-1.5 font-display text-[22px] font-bold leading-snug text-trung sm:text-[24px]">{s.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-tro">{s.body}</p>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQ dạng gập mở */}
        <section id="sec-faq" className="scroll-mt-20 border-t border-line/[0.08] py-14 sm:py-16" aria-labelledby="faq-h">
          <Reveal>
            <p className="text-[13px] font-semibold uppercase tracking-wider text-vang">Giải đáp nhanh</p>
            <h2 id="faq-h" className="mt-1 pt-0.5 font-display text-[clamp(28px,4.2vw,42px)] font-bold leading-[1.15] text-trung [text-wrap:balance]">
              Câu hỏi thường gặp
            </h2>
          </Reveal>
          <div className="mt-6 space-y-3">
            {FAQS.map((item, idx) => (
              <Reveal key={item.q} delay={idx * 50}>
                <details className="surface group rounded-2xl px-5 py-4">
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 font-display text-[18px] font-bold leading-snug text-trung marker:hidden sm:text-[20px]">
                    <span>{item.q}</span>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-then text-vang transition-transform duration-300 group-open:rotate-90" aria-hidden="true">
                      <Icon name="chevronRight" size={18} />
                    </span>
                  </summary>
                  <p className="pt-3 text-[15px] leading-relaxed text-tro">{item.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Lời kêu gọi cuối trang (Final CTA) */}
        <Reveal>
          <section className="py-8 pb-16" aria-labelledby="cta-h">
            <div className="tray khay-van px-6 py-10 text-center sm:px-10 sm:py-14">
              <h2 id="cta-h" className="mx-auto max-w-xl pt-0.5 font-display text-[clamp(30px,5vw,50px)] font-extrabold leading-[1.12] text-trung [text-wrap:balance]">
                Sẵn sàng mở một ván giải trí chưa?
              </h2>
              <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-trung/80 sm:text-[16px]">
                Vào thẳng sảnh để chơi thử ngay với vàng ảo miễn phí, hoặc tạo tài khoản để lưu bảng xếp hạng và khung VIP của riêng bạn.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Magnetic>
                  <button type="button" onClick={() => go('lobby')} className="btn-primary min-h-[54px] rounded-xl px-8 text-[17px] font-bold">
                    Vào sảnh chơi ngay
                  </button>
                </Magnetic>
                {!user && (
                  <button type="button" onClick={() => openAuth('register')} className="btn-secondary min-h-[54px] rounded-xl px-6 text-[16px] font-semibold">
                    Tạo tài khoản miễn phí
                  </button>
                )}
              </div>
            </div>
          </section>
        </Reveal>
      </main>

      <footer className="border-t border-line/[0.08] py-8 text-center text-sm text-tro">{DISCLAIMER}</footer>
    </div>
  );
}
