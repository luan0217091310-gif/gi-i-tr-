import { useRef, useState } from 'react';
import { useAuth } from '../auth/authStore';
import { parseCard } from '../engine/cards';
import { useApp } from '../store/appStore';
import { Dice3D } from '../taixiu/ui/Dice3D';
import { CardFace } from '../ui/components/Card';
import { formatGold } from '../ui/format';
import { AppShell } from '../ui/kit/AppShell';
import { Icon } from '../ui/kit/Icon';
import { ActiveSessionBanner } from '../wallet/ActiveSessionBanner';
import { enterBaccarat, enterTienLen } from '../wallet/sessionController';
import { WALLET_CONFIG } from '../wallet/wallet.config';
import { canClaimFree, totalGold } from '../wallet/walletLogic';
import { useWallet } from '../wallet/walletStore';
import { BaccaratSetup } from './BaccaratSetup';
import { TienLenSetup } from './TienLenSetup';

/**
 * Quạt bài minh hoạ, căn giữa khung. Độ xoè và độ nghiêng lấy từ biến CSS --sp / --tl của khung cha
 * (màn hẹp xoè ít hơn) để lá ngoài cùng không bao giờ chạm mép khay.
 */
function Fan({ cards }: { cards: string[] }) {
  const mid = (cards.length - 1) / 2;
  return (
    <div className="relative h-full w-full">
      {cards.map((c, i) => (
        <div
          key={c}
          className="absolute bottom-0 aspect-[5/7] h-[88%] drop-shadow-[0_10px_14px_rgba(0,0,0,0.5)]"
          style={{
            left: `calc(50% + ${i - mid} * var(--sp, 13%))`,
            translate: '-50% 0',
            transform: `rotate(calc(${i - mid} * var(--tl, 8deg)))`,
            transformOrigin: '50% 100%',
          }}
        >
          <CardFace card={parseCard(c)} />
        </div>
      ))}
    </div>
  );
}

export function Lobby() {
  const go = useApp((s) => s.go);
  const user = useAuth((a) => a.user);
  const wallet = useWallet();
  const [setup, setSetup] = useState<null | 'quick' | 'practice'>(null);
  const [bacSetup, setBacSetup] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [nudge, setNudge] = useState(0);
  const bannerRef = useRef<HTMLDivElement>(null);
  const free = !user && canClaimFree(wallet);
  /** Còn bàn tự chơi đang dở thì chưa mở bàn mới: nhắc thanh phiên dở ở đầu trang thay vì báo lỗi. */
  const needFreeTable = (open: () => void) => {
    if (!useWallet.getState().session) {
      open();
      return;
    }
    setNudge((n) => n + 1);
    requestAnimationFrame(() => {
      bannerRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      bannerRef.current?.focus({ preventScroll: true });
    });
  };
  const greeting = user ? `Chào ${user.displayName}` : 'Hôm nay chơi gì?';

  return (
    <AppShell active="play">
      <h1 className="mb-6 font-display text-[34px] font-bold leading-tight text-trung sm:text-[42px]">{greeting}</h1>

      <ActiveSessionBanner ref={bannerRef} nudge={nudge} />

      {free && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-vang/35 bg-vang/[0.07] px-5 py-4">
          <p className="text-[15px] text-trung">
            Ví còn {formatGold(totalGold(wallet))} vàng, dưới mức {formatGold(WALLET_CONFIG.freeThreshold)}. Bạn có thể nhận thêm để chơi tiếp.
          </p>
          <button type="button" className="btn-primary min-h-[48px] rounded-xl px-5 font-bold" onClick={() => wallet.claimFree()}>
            Nhận {formatGold(WALLET_CONFIG.freeGrant)} vàng ảo
          </button>
        </div>
      )}
      {err && (
        <p role="alert" className="mb-6 rounded-xl border border-son-sang/50 bg-son/15 px-4 py-3 text-[15px]">
          {err}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* Tiến Lên — khay chính */}
        <section className="tray khay-van flex min-h-[420px] flex-col overflow-hidden p-6 sm:p-8" aria-labelledby="g-tl">
          <div className="relative mx-auto h-36 w-full max-w-[340px] [--sp:10.5%] [--tl:7deg] sm:h-52 sm:[--sp:12.5%] sm:[--tl:8deg]">
            <Fan cards={['3S', '8C', 'JD', 'AH', '2H']} />
          </div>
          <div className="mt-auto pt-8">
            <h2 id="g-tl" className="font-display text-[40px] font-extrabold leading-none text-trung">
              Tiến Lên Miền Nam
            </h2>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-trung/80">Mười ba lá, đủ luật chặt heo, chặt chồng, thối, cóng. Máy có bốn cấp từ Tập sự tới Cao thủ.</p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <button type="button" onClick={() => needFreeTable(() => setSetup('quick'))} className="btn-primary min-h-[50px] rounded-xl px-6 text-[16px] font-bold">
                Chơi với máy
              </button>
              <button type="button" onClick={() => go('tienlen-rooms')} className="btn-secondary min-h-[50px] rounded-xl px-5 text-[15px] font-semibold">
                <Icon name="users" size={18} />
                Phòng với bạn bè
              </button>
              <button type="button" onClick={() => needFreeTable(() => setSetup('practice'))} className="btn-ghost min-h-[50px] rounded-xl px-4 text-[15px] font-semibold text-trung/85">
                <Icon name="lightbulb" size={18} />
                Luyện có huấn luyện viên
              </button>
            </div>
          </div>
        </section>

        <div className="grid gap-5">
          {/* Baccarat */}
          <section className="surface flex items-center gap-5 overflow-hidden p-5 sm:p-6" aria-labelledby="g-bac">
            <div className="relative h-28 w-24 shrink-0">
              <div className="absolute left-0 top-1 aspect-[5/7] h-[86%] -rotate-6 drop-shadow-lg">
                <CardFace card={parseCard('9H')} />
              </div>
              <div className="absolute left-7 top-3 aspect-[5/7] h-[86%] rotate-6 drop-shadow-lg">
                <CardFace card={parseCard('KS')} />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="g-bac" className="font-display text-[30px] font-bold leading-none text-trung">
                Baccarat
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-tro">Bốn bàn chung cầu, hoặc bàn học tự chia có giải thích từng ván.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => go('baccarat-rooms')} className="btn-primary min-h-[46px] rounded-xl px-5 font-bold">
                  Chọn bàn
                </button>
                <button type="button" onClick={() => needFreeTable(() => setBacSetup(true))} className="btn-ghost min-h-[46px] rounded-xl px-3 text-[14px] font-semibold text-trung/85">
                  Bàn học
                </button>
              </div>
            </div>
          </section>

          {/* Tài Xỉu */}
          <section className="surface flex items-center gap-5 overflow-hidden p-5 sm:p-6" aria-labelledby="g-tx">
            <div className="flex h-28 w-24 shrink-0 flex-wrap content-center items-center justify-center gap-1.5">
              <Dice3D value={6} size={36} />
              <Dice3D value={3} size={36} tilt={-8} />
              <Dice3D value={5} size={36} tilt={6} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="g-tx" className="font-display text-[30px] font-bold leading-none text-trung">
                Tài Xỉu
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-tro">Ba viên xúc xắc trong bát. Kéo nắp bát để tự mở kết quả.</p>
              <div className="mt-4">
                <button type="button" onClick={() => go('taixiu-rooms')} className="btn-primary min-h-[46px] rounded-xl px-5 font-bold">
                  Chọn bàn
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Học */}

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
    </AppShell>
  );
}
