import { useEffect, useMemo, useState } from 'react';
import type { LiveBetTicket } from '../../../server/db';
import type { LiveTaiXiuState } from '../../../server/liveTables';
import { apiGetLiveTaiXiu, apiPlaceLiveBet } from '../../api/client';
import { playSfx } from '../../audio/sound';
import { useAuth } from '../../auth/authStore';
import { Chip } from '../../baccarat/ui/Chip';
import { DAILY_BET_LIMIT, MAX_CHIPS_PER_ROUND, STANDARD_CHIPS } from '../../shared/vip';
import { useApp } from '../../store/appStore';
import { Confetti } from '../../ui/components/Confetti';
import { DISCLAIMER, Dialog } from '../../ui/components/Dialog';
import { formatGold, shortGold, signedGold } from '../../ui/format';
import { useWallet } from '../../wallet/walletStore';
import { TAIXIU_CONFIG, TAIXIU_LABELS, type TaiXiuBetType } from '../engine/taixiu.config';
import { type TaiXiuBets, settleTaiXiu, taiXiuTotalStake, validateTaiXiuBets } from '../engine/taixiu';
import { DiceBowl } from './DiceBowl';

const TOTAL_BETS: TaiXiuBetType[] = [
  'total4', 'total5', 'total6', 'total7', 'total8', 'total9', 'total10',
  'total11', 'total12', 'total13', 'total14', 'total15', 'total16', 'total17',
];
const SINGLE_BETS: TaiXiuBetType[] = ['single1', 'single2', 'single3', 'single4', 'single5', 'single6'];

export function TaiXiuLiveTable({ tableId }: { tableId: string }) {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const wallet = useWallet();

  const [state, setState] = useState<(LiveTaiXiuState & { myTickets: LiveBetTicket[] }) | null>(null);
  const [chip, setChip] = useState<number>(10_000);
  const [draftBets, setDraftBets] = useState<TaiXiuBets>({});
  const [chipClicks, setChipClicks] = useState(0);
  const [undoStack, setUndoStack] = useState<{ bet: TaiXiuBetType; amount: number }[]>([]);
  const [guestConfirmed, setGuestConfirmed] = useState<{ roundId: string; bets: TaiXiuBets } | null>(null);
  const [guestSettledRound, setGuestSettledRound] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showWinBanner, setShowWinBanner] = useState<{ net: number; key: number } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  // Đồng bộ bàn Live từ server mỗi 1 giây
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const r = await apiGetLiveTaiXiu(tableId);
      if (!alive || !r.ok || !r.data) return;
      setState(r.data);
      if (r.data.user) auth.applyUserSnapshot(r.data.user);
    };
    void poll();
    const id = setInterval(() => void poll(), 1000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [tableId]);

  const roundId = state?.clock.roundId ?? '';
  const phase = state?.clock.phase ?? 'betting';
  const secLeft = state?.clock.phaseRemainingSec ?? 15;
  const maxBet = state?.def.maxBet ?? TAIXIU_CONFIG.limits.maxBet;
  const balance = auth.user ? auth.user.balance : wallet.balance;

  // Khi sang phiên mới, xoá bản nháp cược cũ
  useEffect(() => {
    setDraftBets({});
    setUndoStack([]);
    setChipClicks(0);
  }, [roundId]);

  // Phiếu đã chốt của phiên hiện tại (server nếu đã đăng nhập, hoặc cục bộ nếu chơi thử khách)
  const serverTicket = useMemo(
    () => state?.myTickets.find((t) => t.roundId === roundId) ?? null,
    [state?.myTickets, roundId],
  );

  // Hiện kết quả sau khi mở bát
  const handleRevealed = () => {
    if (!state?.currentRoll) return;
    if (auth.user && serverTicket) {
      const s = settleTaiXiu(serverTicket.bets as TaiXiuBets, state.currentRoll);
      setShowWinBanner({ net: s.net, key: Date.now() });
      if (s.net > 0) playSfx('win');
      else if (s.net < 0) playSfx('lose');
    } else if (!auth.user && guestConfirmed && guestConfirmed.roundId === roundId && guestSettledRound !== roundId) {
      setGuestSettledRound(roundId);
      const s = settleTaiXiu(guestConfirmed.bets, state.currentRoll);
      setShowWinBanner({ net: s.net, key: Date.now() });
      if (s.net > 0) playSfx('win');
      else if (s.net < 0) playSfx('lose');
    }
  };

  const draftStake = taiXiuTotalStake(draftBets);

  const addBet = (bet: TaiXiuBetType, amount = chip) => {
    if (phase !== 'betting') {
      showToast('Đã khoá cược cho phiên này, chờ phiên tiếp theo!');
      return;
    }
    if (serverTicket || (guestConfirmed && guestConfirmed.roundId === roundId)) {
      showToast('Bạn đã chốt cược cho phiên này rồi.');
      return;
    }
    if (chipClicks >= MAX_CHIPS_PER_ROUND) {
      showToast(`Tối đa ${MAX_CHIPS_PER_ROUND} lượt đặt chip mỗi phiên.`);
      return;
    }
    const next: TaiXiuBets = { ...draftBets, [bet]: (draftBets[bet] ?? 0) + amount };
    const err = validateTaiXiuBets(next, balance, maxBet);
    if (err) {
      showToast(err);
      return;
    }
    playSfx('chip');
    setDraftBets(next);
    setUndoStack((s) => [...s, { bet, amount }]);
    setChipClicks((c) => c + 1);
  };

  const allInOn = (bet: TaiXiuBetType) => {
    const allowed = Math.min(balance - draftStake, maxBet - (draftBets[bet] ?? 0));
    const rounded = Math.floor(allowed / 5_000) * 5_000;
    if (rounded < 5_000) {
      showToast('Không đủ số dư hoặc đã chạm mức tối đa của bàn.');
      return;
    }
    addBet(bet, rounded);
  };

  const undoBet = () => {
    if (!undoStack.length) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setChipClicks((c) => Math.max(0, c - 1));
    setDraftBets((prev) => {
      const next = { ...prev };
      const v = (next[last.bet] ?? 0) - last.amount;
      if (v <= 0) delete next[last.bet];
      else next[last.bet] = v;
      return next;
    });
  };

  const confirmBets = async () => {
    if (draftStake <= 0 || phase !== 'betting' || busy) return;
    if (!auth.user) {
      setGuestConfirmed({ roundId, bets: { ...draftBets } });
      showToast(`Đã chốt cược chơi thử ${formatGold(draftStake)} vàng ảo (đăng nhập để lưu vào ví server).`);
      return;
    }
    setBusy(true);
    try {
      const r = await apiPlaceLiveBet(tableId, roundId, draftBets as Record<string, number>);
      if (!r.ok || !r.data) {
        showToast(r.error ?? 'Không đặt cược được.');
        return;
      }
      auth.applyUserSnapshot(r.data.user);
      setDraftBets({});
      setUndoStack([]);
      showToast(`Đã khoá cược ${formatGold(r.data.ticket.totalStake)} vàng trên server!`);
    } finally {
      setBusy(false);
    }
  };

  const shownBets: TaiXiuBets = serverTicket
    ? (serverTicket.bets as TaiXiuBets)
    : guestConfirmed && guestConfirmed.roundId === roundId
      ? guestConfirmed.bets
      : draftBets;

  const history = state?.history ?? [];
  const taiCount = history.filter((h) => h.outcome === 'tai').length;
  const xiuCount = history.filter((h) => h.outcome === 'xiu').length;
  const tripleCount = history.filter((h) => h.outcome === 'triple').length;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,#123e2c_0%,#06140e_80%)] text-white">
      {showWinBanner && showWinBanner.net > 0 && <Confetti count={24} />}

      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-300/20 bg-black/45 px-3 py-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go('taixiu-rooms')} className="btn-secondary min-h-[38px] rounded-lg px-3 text-xs font-bold">
            ← Chọn bàn
          </button>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-amber-300 sm:text-base">{state?.def.name ?? 'Tài Xỉu Live'}</span>
              {state && (
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-emerald-200">
                  Phiên {state.clock.roundInShoe}/{state.clock.roundsPerShoe} · Cầu #{state.clock.shoeIndex}
                </span>
              )}
            </div>
            <div className="text-[10px] text-white/60">
              {auth.user ? `Cược hôm nay: ${formatGold(auth.user.dailyBetUsed)} / ${formatGold(DAILY_BET_LIMIT)}` : 'Chế độ Khách chơi thử · Đăng nhập để lưu sổ giao dịch'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-full border border-amber-300/40 bg-black/55 px-3 py-1 font-bold">
            Ví: <b className="text-amber-300">{formatGold(balance)}</b>
          </span>
          {!auth.user && (
            <button type="button" onClick={() => auth.openAuth('login')} className="btn-primary min-h-[36px] rounded-lg px-3 text-xs font-extrabold">
              Đăng nhập
            </button>
          )}
          <button type="button" onClick={() => setShowRules(true)} className="btn-secondary min-h-[36px] rounded-lg px-3 font-bold" aria-label="Luật và xác suất Tài Xỉu">
            ? Luật
          </button>
        </div>
      </header>

      {/* Main area */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5 scroll-thin">
        <div className="mx-auto grid max-w-6xl gap-3 lg:grid-cols-[1fr_280px]">
          <div className="space-y-3">
            {/* Khu lắc & mở bát 3D */}
            <div className="felt wood-rim relative rounded-3xl px-4 py-2">
              <DiceBowl phase={phase} secLeft={secLeft} roundId={roundId} roll={state?.currentRoll ?? null} onRevealed={handleRevealed} />

              {showWinBanner && phase === 'reveal' && (
                <div className="text-center text-sm font-extrabold">
                  <span className={showWinBanner.net >= 0 ? 'text-emerald-300' : 'text-red-300'}>
                    Kết quả phiếu cược: {signedGold(showWinBanner.net)} vàng ảo
                  </span>
                </div>
              )}
            </div>

            {/* Bàn đặt cược Tài / Xỉu / Chẵn / Lẻ / Bão / Tổng / Mặt */}
            <div className="rounded-2xl border border-amber-300/25 bg-black/35 p-3 space-y-2.5">
              {/* Cửa chính */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {(['tai', 'xiu', 'even', 'odd', 'anyTriple'] as TaiXiuBetType[]).map((b) => {
                  const amt = shownBets[b] ?? 0;
                  const cls =
                    b === 'tai'
                      ? 'border-red-400 bg-red-700/35 text-red-100'
                      : b === 'xiu'
                        ? 'border-blue-400 bg-blue-700/35 text-blue-100'
                        : b === 'anyTriple'
                          ? 'border-amber-400 bg-amber-600/30 text-amber-100 col-span-2 sm:col-span-1'
                          : 'border-emerald-400/60 bg-emerald-800/30 text-emerald-100';
                  return (
                    <div key={b} className={`relative rounded-xl border-2 p-2 text-center transition ${cls}`}>
                      <button
                        type="button"
                        disabled={phase !== 'betting'}
                        onClick={() => addBet(b)}
                        className="flex min-h-[60px] w-full flex-col items-center justify-center disabled:opacity-75"
                      >
                        <span className="text-base font-extrabold">{TAIXIU_LABELS[b]}</span>
                        <span className="text-xs opacity-80">{b === 'anyTriple' ? '30:1' : '1:1'}</span>
                        {amt > 0 && (
                          <span className="mt-1 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-black text-amber-950">
                            {shortGold(amt)}
                          </span>
                        )}
                      </button>
                      {(b === 'tai' || b === 'xiu') && phase === 'betting' && !serverTicket && (
                        <button
                          type="button"
                          onClick={() => allInOn(b)}
                          className="absolute right-1 top-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-400 hover:text-amber-950"
                          title={`Đặt tất tay tối đa vào cửa ${b === 'tai' ? 'Tài' : 'Xỉu'}`}
                        >
                          Tất tay
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Cược tổng điểm 4–17 */}
              <div>
                <div className="mb-1 text-[11px] font-bold text-amber-200">Cược Tổng điểm (6:1 → 60:1)</div>
                <div className="grid grid-cols-7 gap-1">
                  {TOTAL_BETS.map((b) => {
                    const num = b.slice(5);
                    const amt = shownBets[b] ?? 0;
                    return (
                      <button
                        key={b}
                        type="button"
                        disabled={phase !== 'betting'}
                        onClick={() => addBet(b)}
                        className={`flex min-h-[42px] flex-col items-center justify-center rounded-lg border text-xs font-bold transition ${
                          amt > 0 ? 'border-amber-300 bg-amber-500/30 text-white' : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        <span>{num}</span>
                        <span className="text-[10px] text-amber-200/80">{TAIXIU_CONFIG.payouts[b]}:1</span>
                        {amt > 0 && <span className="text-[9px] font-black text-emerald-300">{shortGold(amt)}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cược mặt xúc xắc 1–6 */}
              <div>
                <div className="mb-1 text-[11px] font-bold text-amber-200">Cược Mặt xúc xắc (1 mặt 1:1 · 2 mặt 2:1 · 3 mặt 3:1)</div>
                <div className="grid grid-cols-6 gap-1.5">
                  {SINGLE_BETS.map((b) => {
                    const face = Number(b.slice(6));
                    const amt = shownBets[b] ?? 0;
                    return (
                      <button
                        key={b}
                        type="button"
                        disabled={phase !== 'betting'}
                        onClick={() => addBet(b)}
                        className={`flex min-h-[40px] flex-col items-center justify-center rounded-lg border text-xs font-bold transition ${
                          amt > 0 ? 'border-amber-300 bg-amber-500/30 text-white' : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        <span>Mặt {face}</span>
                        {amt > 0 && <span className="text-[10px] font-black text-emerald-300">{shortGold(amt)}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Thanh bên: Bảng cầu Tài Xỉu 50 phiên & Thống kê */}
          <aside className="rounded-2xl border border-amber-300/25 bg-black/40 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-amber-300">Bảng cầu 50 phiên</span>
              <span className="text-[11px] text-slate-300">{history.length} phiên</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
              <div className="rounded-xl bg-red-600/25 p-2">
                <div className="font-bold text-red-200">Tài</div>
                <div className="text-base font-black text-white">{taiCount}</div>
              </div>
              <div className="rounded-xl bg-blue-600/25 p-2">
                <div className="font-bold text-blue-200">Xỉu</div>
                <div className="text-base font-black text-white">{xiuCount}</div>
              </div>
              <div className="rounded-xl bg-amber-500/25 p-2">
                <div className="font-bold text-amber-200">Bão</div>
                <div className="text-base font-black text-white">{tripleCount}</div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-300 bg-[#f8fafc] p-2">
              <div className="grid grid-cols-8 gap-1">
                {history.length === 0 ? (
                  <span className="col-span-8 py-4 text-center text-xs text-slate-500">Bắt đầu cầu 50 phiên mới…</span>
                ) : (
                  history.map((h) => (
                    <div
                      key={h.roundInShoe}
                      title={`#${h.roundInShoe}: ${h.dice.join('-')} = ${h.total}`}
                      className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-extrabold text-white shadow-sm ${
                        h.outcome === 'triple' ? 'bg-amber-500 text-amber-950' : h.outcome === 'tai' ? 'bg-red-600' : 'bg-blue-600'
                      }`}
                    >
                      {h.total}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl bg-white/5 p-2.5 text-[11px] text-slate-300">
              <b className="text-amber-200">Góc học xác suất:</b> Mọi phiên lắc đều độc lập. Cửa Tài &amp; Xỉu có lợi thế nhà cái thấp nhất (~2,78%), trong khi cược Bão 30:1 có lợi thế nhà cái ~13,9%.
            </div>
          </aside>
        </div>
      </div>

      {/* Khay chip đáy: 5K, 10K, 20K, 50K, 100K, 200K, 500K + Hoàn tác / Xoá / Chốt cược */}
      <footer className="shrink-0 border-t border-amber-300/20 bg-black/55 px-3 py-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 scroll-thin" role="radiogroup" aria-label="Chọn chip Tài Xỉu">
            {STANDARD_CHIPS.map((c) => {
              const disabledChip = c > balance;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={chip === c}
                  aria-label={`Chip ${formatGold(c)}`}
                  disabled={disabledChip}
                  onClick={() => setChip(c)}
                  className={`h-11 w-11 shrink-0 rounded-full transition sm:h-12 sm:w-12 ${
                    disabledChip ? 'cursor-not-allowed opacity-30 grayscale' : chip === c ? '-translate-y-1 scale-105' : 'opacity-90 hover:opacity-100'
                  }`}
                >
                  <Chip value={c} selected={chip === c && !disabledChip} />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" disabled={draftStake === 0 || phase !== 'betting'} onClick={undoBet} className="btn-secondary min-h-[42px] rounded-xl px-3 text-xs font-bold">
              ↶ Hoàn tác
            </button>
            <button
              type="button"
              disabled={draftStake === 0 || phase !== 'betting'}
              onClick={() => {
                setDraftBets({});
                setUndoStack([]);
                setChipClicks(0);
              }}
              className="btn-secondary min-h-[42px] rounded-xl px-3 text-xs font-bold"
            >
              Xoá cược
            </button>
            <button
              type="button"
              disabled={draftStake === 0 || phase !== 'betting' || busy}
              onClick={() => void confirmBets()}
              className="btn-primary min-h-[42px] rounded-xl px-5 text-sm font-extrabold"
            >
              {busy ? 'Đang khoá…' : `Chốt cược (${shortGold(draftStake)})`}
            </button>
          </div>
        </div>
        <div className="mt-1 text-center text-[10px] text-white/50">{DISCLAIMER}</div>
      </footer>

      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full border border-amber-300/50 bg-slate-950/95 px-4 py-1.5 text-xs font-bold text-amber-200 shadow-2xl">
          {toast}
        </div>
      )}

      {showRules && (
        <Dialog title="Luật & Xác suất Tài Xỉu Xúc Xắc 3D" onClose={() => setShowRules(false)}>
          <div className="space-y-2.5 text-sm text-slate-200">
            <p>Dùng 3 viên xúc xắc 6 mặt (tổng từ 3 đến 18). Mọi bàn Live đồng bộ chu kỳ <b>15s nhận cược → 3s lắc bát → 20s tự mở bát</b>, hết 50 phiên tự mở cầu mới.</p>
            <ul className="list-disc space-y-1 pl-5 text-xs text-slate-300">
              <li><b>Tài (11–17) / Xỉu (4–10):</b> Trả 1:1. Nếu ra <b>Bão</b> (3 viên giống hệt nhau) thì cả Tài, Xỉu, Chẵn, Lẻ đều thua.</li>
              <li><b>Bão bất kỳ:</b> 3 viên giống nhau (1-1-1 đến 6-6-6), trả <b>30:1</b>.</li>
              <li><b>Tổng điểm 4–17:</b> Trả từ <b>6:1</b> (tổng 9–12) tới <b>60:1</b> (tổng 4 hoặc 17).</li>
              <li><b>Mặt xúc xắc 1–6:</b> Xuất hiện 1 mặt trả 1:1, 2 mặt trả 2:1, 3 mặt trả 3:1.</li>
              <li><b>Kéo mở bát:</b> Chỉ thay đổi hiển thị tại thiết bị của bạn; kết quả do server quyết định khi khoá cược.</li>
            </ul>
          </div>
        </Dialog>
      )}
    </div>
  );
}
