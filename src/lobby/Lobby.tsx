import { useEffect, useState } from 'react';
import { type BackendStatus, getBackendStatus, subscribeBackendStatus } from '../api/client';
import { useAuth } from '../auth/authStore';
import { LESSONS } from '../coach/lessons/lessons';
import puzzlesData from '../coach/puzzles/puzzles.json';
import { parseCard } from '../engine/cards';
import { APP_BRAND } from '../shared/vip';
import { useApp } from '../store/appStore';
import { useLearning } from '../store/learningStore';
import { Dice3D } from '../taixiu/ui/Dice3D';
import { Avatar } from '../ui/components/Avatar';
import { CardFace } from '../ui/components/Card';
import { DISCLAIMER } from '../ui/components/Dialog';
import { formatGold } from '../ui/format';
import { enterBaccarat, enterTienLen } from '../wallet/sessionController';
import { WALLET_CONFIG } from '../wallet/wallet.config';
import { canClaimFree, totalGold } from '../wallet/walletLogic';
import { useWallet } from '../wallet/walletStore';
import { BaccaratSetup } from './BaccaratSetup';
import { GameCard } from './GameCard';
import { TienLenSetup } from './TienLenSetup';

function FanArt({ cards }: { cards: string[] }) {
  return (
    <div className="relative h-full w-full">
      {cards.map((c, i) => (
        <div
          key={c}
          className="absolute bottom-0 h-[78%] w-[46%] drop-shadow-lg"
          style={{ left: `${8 + i * 16}%`, transform: `rotate(${(i - (cards.length - 1) / 2) * 12}deg)`, transformOrigin: 'bottom center' }}
        >
          <CardFace card={parseCard(c)} />
        </div>
      ))}
    </div>
  );
}

export function ChipIcon({ color = '#c81e1e', label }: { color?: string; label?: string }) {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full">
      <circle cx="50" cy="50" r="47" fill={color} stroke="#111" strokeWidth="2" />
      {Array.from({ length: 8 }).map((_, i) => (
        <rect key={i} x="45" y="4" width="10" height="16" rx="2" fill="#fff" transform={`rotate(${i * 45} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="30" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="6 5" />
      {label && (
        <text x="50" y="58" textAnchor="middle" fontSize="24" fontWeight="800" fill="#fff">
          {label}
        </text>
      )}
    </svg>
  );
}

export function Lobby() {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const wallet = useWallet();
  const learning = useLearning();
  const [setup, setSetup] = useState<null | 'quick' | 'practice'>(null);
  const [bacSetup, setBacSetup] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [backend, setBackend] = useState<BackendStatus>(getBackendStatus);
  const free = !auth.user && canClaimFree(wallet);

  useEffect(() => subscribeBackendStatus(setBackend), []);

  const shownBalance = auth.user ? auth.user.balance : wallet.balance;

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#12402d_0%,#071a12_70%)] scroll-thin">
      {/* Thanh trên */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-amber-300/20 bg-black/45 px-3 py-2 backdrop-blur sm:px-6">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go('landing')} className="h-10 w-10 shrink-0" title="Về trang giới thiệu">
            <img src="./icon.svg" alt={APP_BRAND} className="h-full w-full" />
          </button>
          <div className="leading-tight">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-extrabold text-amber-300 sm:text-lg">{APP_BRAND}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  backend === 'connected'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : backend === 'offline'
                      ? 'bg-rose-500/25 text-rose-200'
                      : 'bg-amber-400/20 text-amber-200'
                }`}
              >
                {backend === 'connected' ? '● Backend đã kết nối' : backend === 'offline' ? '○ Ngoại tuyến (chỉ chơi máy)' : '… Đang kết nối'}
              </span>
            </div>
            <div className="text-[11px] text-slate-300">Chơi với máy · Chơi với bạn · Học chiến thuật</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-amber-300/50 bg-black/50 px-3" title="Số dư ví vàng ảo">
            <span className="text-[11px] text-slate-300">Ví</span>
            <b className="text-sm text-amber-300 sm:text-base">{formatGold(shownBalance)}</b>
          </div>

          <button type="button" className="btn-primary min-h-[40px] rounded-full px-3 text-xs font-extrabold" onClick={() => go('rewards')}>
            Ưu đãi 5M/ngày
          </button>
          <button type="button" className="btn-secondary min-h-[40px] rounded-full px-3 text-xs font-bold" onClick={() => go('leaderboard')}>
            BXH VIP
          </button>
          <button type="button" className="btn-secondary min-h-[40px] rounded-full px-3 text-xs font-bold" onClick={() => go('wallet')}>
            Ví &amp; Sổ GD
          </button>
          <button type="button" className="btn-secondary min-h-[40px] rounded-full px-3 text-xs font-bold" onClick={() => go('stats')}>
            Thống kê
          </button>
          <button type="button" className="btn-secondary min-h-[40px] rounded-full px-3 text-xs font-bold" onClick={() => go('settings')}>
            Cài đặt
          </button>

          {auth.user ? (
            <button
              type="button"
              onClick={() => go('profile')}
              className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-amber-300/45 bg-black/55 px-2.5 text-xs font-bold hover:bg-black/75"
              title="Hồ sơ, chỉnh Avatar & Cấp VIP"
            >
              <span className="h-7 w-7 overflow-hidden rounded-full ring-2" style={{ ['--tw-ring-color' as string]: auth.user.vipRing }}>
                {auth.user.avatarImage ? <img src={auth.user.avatarImage} alt="" className="h-full w-full object-cover" /> : <Avatar variant={auth.user.avatarVariant} human />}
              </span>
              <span className="hidden md:inline">{auth.user.displayName}</span>
              <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-200">VIP {auth.user.vipLevel}</span>
            </button>
          ) : (
            <button type="button" onClick={() => auth.openAuth('login')} className="btn-secondary min-h-[40px] rounded-full border-amber-300/60 px-3 text-xs font-extrabold text-amber-200">
              Đăng nhập
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-6">
        {free && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/50 bg-amber-400/10 p-3">
            <span className="text-sm">
              Ví khách còn dưới {formatGold(WALLET_CONFIG.freeThreshold)} vàng ({formatGold(totalGold(wallet))}).
            </span>
            <button type="button" className="btn-primary min-h-[42px] rounded-xl px-4 text-xs font-extrabold" onClick={() => wallet.claimFree()}>
              Nhận {formatGold(WALLET_CONFIG.freeGrant)} vàng ảo miễn phí
            </button>
          </div>
        )}
        {err && <div className="mb-3 rounded-xl bg-red-900/60 px-3 py-2 text-sm">{err}</div>}

        {/* Góc học tập & phân tách Chơi với bạn / Học chơi */}
        <section className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/30 bg-black/35 px-4 py-3">
          <div className="space-y-0.5">
            <div className="text-sm font-extrabold text-amber-300">Góc học tập &amp; Huấn luyện AI</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
              <span>Bài học Tiến Lên: <b className="text-emerald-300">{learning.lessonsDone.length}/{LESSONS.length}</b></span>
              <span>Thế bài tàn cuộc: <b className="text-emerald-300">{learning.puzzlesSolved.length}/{puzzlesData.length}</b></span>
              <span>Ván Baccarat đã phân tích: <b className="text-amber-200">{learning.baccaratCoupsStudied}</b></span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setSetup('practice')} className="btn-secondary min-h-[38px] rounded-xl px-3 text-xs font-bold">
              Luyện Tiến Lên HLV
            </button>
            <button type="button" onClick={() => go('lessons')} className="btn-secondary min-h-[38px] rounded-xl px-3 text-xs font-bold">
              10 Bài học
            </button>
            <button type="button" onClick={() => go('puzzles')} className="btn-secondary min-h-[38px] rounded-xl px-3 text-xs font-bold">
              16 Thế bài
            </button>
          </div>
        </section>

        {/* 3 Game chính */}
        <div className="grid gap-4 lg:grid-cols-3">
          <GameCard
            title="Tiến Lên Miền Nam"
            subtitle="Chơi với máy 4 cấp · Chơi Online cùng bạn bè"
            accent="green"
            art={<FanArt cards={['3S', '7H', 'QD', '2H']} />}
            rules={[
              '4 người, mỗi người 13 lá; ai hết bài trước về Nhất.',
              'Chơi nhanh với máy AI, luyện cùng HLV, hoặc tạo phòng mã 6 ký tự đấu với bạn bè.',
              'Đủ luật chặt, chặt chồng, tới trắng, cóng, thối & xem lại ván.',
            ]}
            playLabel="Vào Phòng / Chơi Online"
            onPlay={() => go('tienlen-rooms')}
            extra={
              <>
                <button type="button" className="btn-secondary min-h-[42px] flex-1 rounded-xl px-3 text-xs font-bold" onClick={() => setSetup('quick')}>
                  Chơi nhanh với Máy
                </button>
                <button type="button" className="btn-secondary min-h-[42px] flex-1 rounded-xl px-3 text-xs font-bold" onClick={() => setSetup('practice')}>
                  Luyện tập HLV
                </button>
              </>
            }
          />

          <GameCard
            title="Baccarat Live"
            subtitle="4 bàn chung cầu 50 ván · 5 Bảng cầu + Học luật"
            accent="red"
            art={
              <div className="relative h-full w-full">
                <div className="absolute left-0 top-0 h-[80%] w-[44%] -rotate-6 drop-shadow-lg">
                  <CardFace card={parseCard('9H')} />
                </div>
                <div className="absolute left-[30%] top-[6%] h-[80%] w-[44%] rotate-6 drop-shadow-lg">
                  <CardFace card={parseCard('KS')} />
                </div>
                <div className="absolute bottom-0 right-0 h-[42%] w-[36%]">
                  <ChipIcon color="#1d4ed8" />
                </div>
              </div>
            }
            rules={[
              'Bàn Live đồng bộ 15s đặt cược → 20s tự lật lá (hết giờ tự mở), 50 ván/cầu.',
              'Có cả Bàn Học Tập riêng (shoe 8 bộ giữ nguyên luật lá cắt, giải thích từng ván).',
              'Đủ 5 bảng cầu & mô phỏng Hỏi Cái / Hỏi Con, chip 5K → 500K + Tất tay.',
            ]}
            playLabel="Chọn bàn Baccarat Live"
            onPlay={() => go('baccarat-rooms')}
            extra={
              <button type="button" className="btn-secondary min-h-[42px] w-full rounded-xl px-3 text-xs font-bold" onClick={() => setBacSetup(true)}>
                Mở nhanh Bàn Học Tập (Solo 8 bộ)
              </button>
            }
          />

          <GameCard
            title="Tài Xỉu Xúc Xắc 3D"
            subtitle="Lắc bát 3D · Kéo mở bát 20s · Cầu 50 phiên"
            accent="green"
            art={
              <div className="flex h-full w-full items-center justify-center gap-1.5">
                <Dice3D value={6} size={44} tilt={-10} />
                <Dice3D value={4} size={46} tilt={6} />
                <Dice3D value={1} size={44} tilt={-5} />
              </div>
            }
            rules={[
              '3 bàn Live chạy liên tục: 15s nhận cược → 3s lắc bát → 20s kéo mở bát trực quan.',
              'Hết 20s bát tự động mở ra, khớp kết quả server, tạo cầu mới mỗi 50 phiên.',
              'Đủ cửa Tài/Xỉu, Chẵn/Lẻ, Bão 30:1, Tổng 4–17, Mặt 1–6 & Tất tay.',
            ]}
            playLabel="Chọn bàn Tài Xỉu 3D"
            onPlay={() => go('taixiu-rooms')}
            extra={
              <button type="button" className="btn-secondary min-h-[42px] w-full rounded-xl px-3 text-xs font-bold" onClick={() => go('taixiu-live', 'tx-classic')}>
                Vào nhanh Bàn Cổ Điển
              </button>
            }
          />
        </div>

        <footer className="mt-6 pb-4 text-center text-sm text-white/60">{DISCLAIMER}</footer>
      </main>

      {bacSetup && (
        <BaccaratSetup
          onCancel={() => setBacSetup(false)}
          onEnter={(tableType, amount) => {
            try {
              enterBaccarat(tableType, amount);
              setBacSetup(false);
              setErr(null);
            } catch (e) {
              setErr(e instanceof Error ? e.message : 'Không vào bàn được.');
              setBacSetup(false);
            }
          }}
        />
      )}

      {setup && (
        <TienLenSetup
          initialMode={setup}
          onCancel={() => setSetup(null)}
          onEnter={(cfg, amount) => {
            try {
              enterTienLen(cfg, amount);
              setSetup(null);
              setErr(null);
            } catch (e) {
              setErr(e instanceof Error ? e.message : 'Không vào bàn được.');
              setSetup(null);
            }
          }}
        />
      )}
    </div>
  );
}
