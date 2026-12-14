import { useEffect, useMemo, useState } from 'react';
import type { LiveBetTicket } from '../../../server/db';
import type { LiveBaccaratState } from '../../../server/liveTables';
import { apiGetLiveBaccarat, apiPlaceLiveBet } from '../../api/client';
import { playSfx } from '../../audio/sound';
import { useAuth } from '../../auth/authStore';
import { DAILY_BET_LIMIT, MAX_CHIPS_PER_ROUND, STANDARD_CHIPS } from '../../shared/vip';
import { useApp } from '../../store/appStore';
import { useSettings } from '../../store/settingsStore';
import { CardBack } from '../../ui/components/Card';
import { Confetti } from '../../ui/components/Confetti';
import { DISCLAIMER, Dialog } from '../../ui/components/Dialog';
import { formatGold, shortGold, signedGold } from '../../ui/format';
import { useWallet } from '../../wallet/walletStore';
import { ALL_BETS, type BetType, type TableType } from '../engine/baccarat.config';
import { handTotal } from '../engine/cards';
import { type Bets, type Outcome, betOutcome, settleBets, totalStake, validateBets } from '../engine/payouts';
import { explainCoup } from '../explain/explainCoup';
import { BacCard } from './BacCard';
import { BetBoard } from './BetBoard';
import { Chip } from './Chip';
import { RoadsFullModal, RoadsPanel } from './RoadsPanel';
import { RulesModal } from './RulesModal';

/**
 * Bàn Baccarat Live đồng bộ chung cầu 50 ván:
 * - 15s đặt cược (bài ẩn hoàn toàn) → 3s chia bài úp → 20s người chơi tự lật từng lá hoặc bấm "Lật hết";
 *   hết 20s tự động mở toàn bộ bài, cập nhật 5 bảng cầu & trả thưởng một lần duy nhất trên server.
 */
export function BaccaratLiveTable({ tableId }: { tableId: string }) {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const wallet = useWallet();
  const fourColor = useSettings((s) => s.fourColor);

  const [state, setState] = useState<(LiveBaccaratState & { myTickets: LiveBetTicket[] }) | null>(null);
  const [chip, setChip] = useState<number>(10_000);
  const [draftBets, setDraftBets] = useState<Bets>({});
  const [undoStack, setUndoStack] = useState<{ bet: BetType; amount: number }[]>([]);
  const [chipClicks, setChipClicks] = useState(0);
  const [guestConfirmed, setGuestConfirmed] = useState<{ roundId: string; bets: Bets } | null>(null);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [ask, setAsk] = useState<'B' | 'P' | null>(null);
  const [expandRoads, setExpandRoads] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [infoBet, setInfoBet] = useState<BetType | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  // Đồng bộ bàn Live từ server mỗi 1 giây
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const r = await apiGetLiveBaccarat(tableId);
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
  const tableType: TableType = state?.def.tableType ?? 'commission';
  const maxBet = state?.def.maxBet ?? 500_000;
  const balance = auth.user ? auth.user.balance : wallet.balance;
  const coup = state?.currentCoup ?? null;

  // Reset bản nháp & trạng thái lật lá khi sang ván mới
  useEffect(() => {
    setDraftBets({});
    setUndoStack([]);
    setChipClicks(0);
    setFlipped({});
  }, [roundId]);

  // Khi vào pha reveal còn <= 1s cuối -> tự động mở toàn bộ bài nếu người chơi chưa mở
  useEffect(() => {
    if (phase === 'reveal' && coup && secLeft <= 1) {
      const all: Record<string, boolean> = {};
      coup.player.forEach((_, i) => (all[`P${i}`] = true));
      coup.banker.forEach((_, i) => (all[`B${i}`] = true));
      setFlipped(all);
    }
  }, [phase, secLeft, coup]);

  const allRevealed = useMemo(() => {
    if (!coup || phase !== 'reveal') return false;
    return coup.player.every((_, i) => flipped[`P${i}`]) && coup.banker.every((_, i) => flipped[`B${i}`]);
  }, [coup, phase, flipped]);

  const flipAll = () => {
    if (!coup || phase !== 'reveal') return;
    playSfx('play');
    const all: Record<string, boolean> = {};
    coup.player.forEach((_, i) => (all[`P${i}`] = true));
    coup.banker.forEach((_, i) => (all[`B${i}`] = true));
    setFlipped(all);
  };

  const toggleCard = (key: string) => {
    if (phase !== 'reveal' || !coup) return;
    playSfx('deal');
    setFlipped((prev) => ({ ...prev, [key]: true }));
  };

  const serverTicket = useMemo(() => state?.myTickets.find((t) => t.roundId === roundId) ?? null, [state?.myTickets, roundId]);
  const activeBets: Bets = serverTicket
    ? (serverTicket.bets as Bets)
    : guestConfirmed && guestConfirmed.roundId === roundId
      ? guestConfirmed.bets
      : draftBets;

  const draftStake = totalStake(draftBets);

  const placeDraft = (bet: BetType, amount = chip) => {
    if (phase !== 'betting') {
      setToast('Đã hết 15s đặt cược — vui lòng đợi ván mới!');
      return;
    }
    if (serverTicket || (guestConfirmed && guestConfirmed.roundId === roundId)) {
      setToast('Bạn đã chốt cược cho ván này rồi.');
      return;
    }
    if (chipClicks >= MAX_CHIPS_PER_ROUND) {
      setToast(`Tối đa ${MAX_CHIPS_PER_ROUND} lượt đặt chip mỗi ván.`);
      return;
    }
    const next: Bets = { ...draftBets, [bet]: (draftBets[bet] ?? 0) + amount };
    if (totalStake(next) > maxBet) {
      setToast(`Tổng cược bàn này tối đa ${formatGold(maxBet)} vàng.`);
      return;
    }
    const err = validateBets(next, balance);
    if (err) {
      setToast(err);
      return;
    }
    playSfx('chip');
    setDraftBets(next);
    setUndoStack((s) => [...s, { bet, amount }]);
    setChipClicks((c) => c + 1);
  };

  const allIn = (bet: 'player' | 'banker') => {
    const allowed = Math.min(balance - draftStake, maxBet - draftStake);
    const rounded = Math.floor(allowed / 5_000) * 5_000;
    if (rounded < 5_000) {
      setToast('Không đủ số dư để tất tay.');
      return;
    }
    placeDraft(bet, rounded);
  };

  const undo = () => {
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
      setToast(`Đã chốt cược chơi thử ${formatGold(draftStake)} vàng (đăng nhập để lưu vào ví server).`);
      return;
    }
    setBusy(true);
    try {
      const r = await apiPlaceLiveBet(tableId, roundId, draftBets as Record<string, number>);
      if (!r.ok || !r.data) {
        setToast(r.error ?? 'Không chốt cược được.');
        return;
      }
      auth.applyUserSnapshot(r.data.user);
      setDraftBets({});
      setUndoStack([]);
      setToast(`Đã khoá cược ${formatGold(r.data.ticket.totalStake)} vàng trên server!`);
    } finally {
      setBusy(false);
    }
  };

  const settlement = useMemo(() => {
    if (!allRevealed || !coup || totalStake(activeBets) <= 0) return null;
    return settleBets(activeBets, coup, tableType);
  }, [allRevealed, coup, activeBets, tableType]);

  const outcomes = useMemo(() => {
    if (!allRevealed || !coup) return null;
    const map: Partial<Record<BetType, Outcome>> = {};
    for (const b of ALL_BETS) map[b] = betOutcome(b, coup, tableType).outcome;
    return map;
  }, [allRevealed, coup, tableType]);

  const explanation = useMemo(() => {
    if (!allRevealed || !coup) return null;
    return explainCoup(coup, tableType, settlement ?? settleBets({}, coup, tableType));
  }, [allRevealed, coup, tableType, settlement]);

  const pShownCards = coup ? coup.player.filter((_, i) => flipped[`P${i}`]) : [];
  const bShownCards = coup ? coup.banker.filter((_, i) => flipped[`B${i}`]) : [];

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,#3c0f19_0%,#0b0507_80%)] text-white">
      {settlement && settlement.net > 0 && <Confetti count={24} />}

      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-300/20 bg-black/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go('baccarat-rooms')} className="btn-secondary min-h-[38px] rounded-lg px-3 text-xs font-bold">
            ← Chọn bàn
          </button>
          <div className="leading-tight">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-extrabold text-amber-300 sm:text-base">{state?.def.name ?? 'Baccarat Live'}</span>
              {state && (
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-emerald-200">
                  Ván {state.clock.roundInShoe}/{state.clock.roundsPerShoe} · Cầu #{state.clock.shoeIndex}
                </span>
              )}
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                  phase === 'betting' ? 'bg-emerald-500/30 text-emerald-200' : phase === 'action' ? 'bg-amber-500/30 text-amber-200' : 'bg-sky-500/30 text-sky-200'
                }`}
              >
                {phase === 'betting' ? `Nhận cược ${secLeft}s` : phase === 'action' ? `Đang chia ${secLeft}s` : `Tự mở bài ${secLeft}s`}
              </span>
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
          <button type="button" onClick={() => setShowRules(true)} className="btn-secondary min-h-[36px] rounded-lg px-3 font-bold">
            ? Luật
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5 scroll-thin">
        <div className="mx-auto grid max-w-6xl gap-3 lg:grid-cols-[1fr_300px]">
          <div className="space-y-2.5">
            {/* Khu chia & tự lật từng lá bài (20s) */}
            <div className="felt wood-rim rounded-3xl p-3">
              <div className="grid grid-cols-2 gap-3">
                {/* Cửa CON */}
                <div className={`rounded-2xl border-2 border-blue-400/70 bg-blue-950/35 p-2.5 ${allRevealed && coup?.winner === 'P' ? 'ring-4 ring-blue-300/80' : ''}`}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-blue-200">CON (Player)</span>
                    <span className="grid h-8 min-w-8 place-items-center rounded-full bg-blue-600 px-2 text-base font-black text-white">
                      {pShownCards.length ? handTotal(pShownCards) : '–'}
                    </span>
                  </div>
                  <div className="flex h-24 items-center justify-center gap-2 sm:h-28">
                    {phase === 'betting' ? (
                      <div className="text-center text-xs text-blue-100/75">Đặt cược còn {secLeft}s…</div>
                    ) : coup ? (
                      coup.player.map((c, i) => {
                        const key = `P${i}`;
                        const isOpen = !!flipped[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => toggleCard(key)}
                            disabled={phase !== 'reveal' || isOpen}
                            className={`h-full transition ${i === 2 ? 'ml-2 h-[78%]' : ''} ${phase === 'reveal' && !isOpen ? 'cursor-pointer hover:-translate-y-1 ring-2 ring-amber-300/70 rounded-lg' : ''}`}
                            title={isOpen ? undefined : 'Chạm để tự lật lá bài này'}
                          >
                            {isOpen ? <BacCard card={c} sideways={i === 2} instant fourColor={fourColor} /> : <div className="aspect-[5/7] h-full"><CardBack /></div>}
                          </button>
                        );
                      })
                    ) : null}
                  </div>
                </div>

                {/* Cửa CÁI */}
                <div className={`rounded-2xl border-2 border-red-400/70 bg-red-950/35 p-2.5 ${allRevealed && coup?.winner === 'B' ? 'ring-4 ring-red-300/80' : ''}`}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-red-200">CÁI (Banker)</span>
                    <span className="grid h-8 min-w-8 place-items-center rounded-full bg-red-600 px-2 text-base font-black text-white">
                      {bShownCards.length ? handTotal(bShownCards) : '–'}
                    </span>
                  </div>
                  <div className="flex h-24 items-center justify-center gap-2 sm:h-28">
                    {phase === 'betting' ? (
                      <div className="text-center text-xs text-red-100/75">Bài sẽ chia sau {secLeft}s…</div>
                    ) : coup ? (
                      coup.banker.map((c, i) => {
                        const key = `B${i}`;
                        const isOpen = !!flipped[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => toggleCard(key)}
                            disabled={phase !== 'reveal' || isOpen}
                            className={`h-full transition ${i === 2 ? 'ml-2 h-[78%]' : ''} ${phase === 'reveal' && !isOpen ? 'cursor-pointer hover:-translate-y-1 ring-2 ring-amber-300/70 rounded-lg' : ''}`}
                            title={isOpen ? undefined : 'Chạm để tự lật lá bài này'}
                          >
                            {isOpen ? <BacCard card={c} sideways={i === 2} instant fourColor={fourColor} /> : <div className="aspect-[5/7] h-full"><CardBack /></div>}
                          </button>
                        );
                      })
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Thanh hướng dẫn mở bài / kết quả */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                {phase === 'reveal' && !allRevealed ? (
                  <>
                    <span className="font-semibold text-amber-200">Chạm từng lá bài úp để tự lật — tự mở toàn bộ sau {secLeft}s</span>
                    <button type="button" onClick={flipAll} className="btn-primary min-h-[34px] rounded-full px-4 text-xs font-extrabold">
                      Lật hết ngay
                    </button>
                  </>
                ) : explanation ? (
                  <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl bg-black/45 px-3 py-1.5">
                    <span className="font-bold text-amber-200">{explanation.shortLine}</span>
                    {settlement && (
                      <span className={`font-black ${settlement.net >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                        Phiếu cược: {signedGold(settlement.net)} vàng
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-emerald-100/80">
                    {phase === 'betting' ? 'Chọn chip bên dưới, bấm vào cửa cược rồi bấm “Chốt cược” trước khi hết 15 giây.' : 'Đang chia bài từ shoe đồng bộ…'}
                  </span>
                )}
              </div>
            </div>

            {/* Bàn đặt cược 12 cửa */}
            <div className="h-[250px] sm:h-[270px]">
              <BetBoard
                bets={activeBets}
                outcomes={outcomes}
                table={tableType}
                disabled={phase !== 'betting'}
                onPlace={(b) => placeDraft(b)}
                onInfo={(b) => setInfoBet(b)}
              />
            </div>
          </div>

          {/* Thanh bên: 5 bảng cầu chung của bàn Live */}
          <aside className="rounded-2xl border border-amber-300/25 bg-black/45 p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-amber-300">
              <span>5 Bảng cầu chung (50 ván)</span>
              <span className="text-[10px] text-slate-300">{state?.playersOnline ?? 0} người xem</span>
            </div>
            <div className="h-[460px]">
              <RoadsPanel results={state?.history ?? []} ask={ask} onAsk={setAsk} onExpand={() => setExpandRoads(true)} />
            </div>
          </aside>
        </div>
      </div>

      {/* Khay chip đáy: 5K, 10K, 20K, 50K, 100K, 200K, 500K + Tất tay Con/Cái + Chốt cược */}
      <footer className="shrink-0 border-t border-amber-300/20 bg-black/60 px-3 py-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 scroll-thin" role="radiogroup" aria-label="Chọn chip Baccarat">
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
            <button type="button" disabled={phase !== 'betting' || !!serverTicket} onClick={() => allIn('player')} className="btn-secondary min-h-[40px] rounded-xl px-2.5 text-xs font-bold">
              Tất tay CON
            </button>
            <button type="button" disabled={phase !== 'betting' || !!serverTicket} onClick={() => allIn('banker')} className="btn-secondary min-h-[40px] rounded-xl px-2.5 text-xs font-bold">
              Tất tay CÁI
            </button>
            <button type="button" disabled={draftStake === 0 || phase !== 'betting'} onClick={undo} className="btn-secondary min-h-[40px] rounded-xl px-2.5 text-xs font-bold">
              ↶ Hoàn tác
            </button>
            <button
              type="button"
              disabled={draftStake === 0 || phase !== 'betting' || busy}
              onClick={() => void confirmBets()}
              className="btn-primary min-h-[40px] rounded-xl px-4 text-sm font-extrabold"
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

      {expandRoads && <RoadsFullModal results={state?.history ?? []} ask={ask} onAsk={setAsk} onClose={() => setExpandRoads(false)} />}
      {showRules && <RulesModal tableType={tableType} onClose={() => setShowRules(false)} />}
      {infoBet && (
        <Dialog title="Thông tin cửa cược" onClose={() => setInfoBet(null)}>
          <p className="text-sm text-slate-200">
            Mở cửa sổ <b>? Luật</b> để xem đầy đủ tỉ lệ trả thưởng, ma trận rút lá thứ ba và lợi thế nhà cái cho từng cửa.
          </p>
        </Dialog>
      )}
    </div>
  );
}
