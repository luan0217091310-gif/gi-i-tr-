import { useEffect, useMemo, useRef, useState } from 'react';
import type { LiveBetTicket } from '../../../server/db';
import type { LiveBaccaratState } from '../../../server/liveTables';
import { apiGetLiveBaccarat, apiGetLiveRoundResult, apiPlaceLiveBet } from '../../api/client';
import { playSfx } from '../../audio/sound';
import { useAuth } from '../../auth/authStore';
import { MAX_CHIPS_PER_ROUND } from '../../shared/vip';
import { useApp } from '../../store/appStore';
import { useSettings } from '../../store/settingsStore';
import { Dialog, Segmented } from '../../ui/components/Dialog';
import { formatGold, shortGold } from '../../ui/format';
import { Gold, SubTabs } from '../../ui/kit/AppShell';
import { useChipThrow } from '../../ui/kit/ChipThrow';
import { type ChipPick, ChipRail, type ChipRefs, chipEl } from '../../ui/kit/ChipRail';
import { Icon } from '../../ui/kit/Icon';
import { CountdownRing, HonestTips, type LivePhase, PhaseBar, PhasePill, TableHeader, ResultSpotlight } from '../../ui/kit/TableChrome';
import { toast } from '../../ui/kit/Toast';
import { clearGuestTicket, type GuestLiveTicket, loadGuestTicket, saveGuestTicket } from '../../wallet/guestLiveTickets';
import { useWallet } from '../../wallet/walletStore';
import { ALL_BETS, BACCARAT_CONFIG, BET_LABELS, type BetType, type TableType, isMainBet, payoutLabel } from '../engine/baccarat.config';
import { type BCard, cardPoint, handTotal } from '../engine/cards';
import { type Bets, type Outcome, betOutcome, settleBets, totalStake, validateBets } from '../engine/payouts';
import { BET_GUIDES } from '../explain/betInfo';
import { explainCoup } from '../explain/explainCoup';
import { BetBoard } from './BetBoard';
import { RoadsFullModal, RoadsPanel } from './RoadsPanel';
import { RulesModal } from './RulesModal';
import { FlipCard, PeelCard } from './TableCard';

type Key = 'P0' | 'B0' | 'P1' | 'B1' | 'P2' | 'B2';
const ORDER: Key[] = ['P0', 'B0', 'P1', 'B1', 'P2', 'B2'];
const FIRST_FOUR: Key[] = ['P0', 'B0', 'P1', 'B1'];
/** Độ lệch khi đặt lá xuống, như tay người chia. */
const TILT: Record<Key, number> = {
  P0: -2.2,
  P1: 1.6,
  P2: -1,
  B0: 1.8,
  B1: -1.4,
  B2: 1.2,
};
const PHASE_LABELS = {
  betting: 'Đặt cửa',
  action: 'Chia bài',
  reveal: 'Mở bài',
} as const;

function cardOf(coup: { player: BCard[]; banker: BCard[] }, k: Key): BCard | undefined {
  return (k[0] === 'P' ? coup.player : coup.banker)[Number(k[1])];
}

/**
 * Bàn Baccarat chung cầu trên server: 15 giây đặt cửa → 3 giây chia 4 lá úp → 20 giây mở bài.
 * Mở bài có hai chế độ: Tự động (lật lần lượt từng lá theo thứ tự chia) hoặc Tự nặn (kéo lưng bài).
 * Lá thứ ba chỉ được chia ra sau khi 4 lá đầu đã mở, đúng trình tự bàn thật.
 */
export function BaccaratLiveTable({ tableId }: { tableId: string }) {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const walletBal = useWallet((w) => w.balance);
  const fourColor = useSettings((s) => s.fourColor);
  const squeeze = useSettings((s) => s.bacSqueeze);
  const setSettings = useSettings((s) => s.set);

  const [state, setState] = useState<(LiveBaccaratState & { myTickets: LiveBetTicket[] }) | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [chip, setChip] = useState<ChipPick>(10_000);
  const [draftBets, setDraftBets] = useState<Bets>({});
  const [undoStack, setUndoStack] = useState<{ bet: BetType; amount: number }[]>([]);
  const [chipClicks, setChipClicks] = useState(0);
  const [guestTicket, setGuestTicket] = useState<GuestLiveTicket<Bets> | null>(() => loadGuestTicket<Bets>(tableId));
  const [localServerTicket, setLocalServerTicket] = useState<LiveBetTicket | null>(null);
  const [opened, setOpened] = useState<Set<Key>>(new Set());
  const [resultReady, setResultReady] = useState(false);
  const [ask, setAsk] = useState<'B' | 'P' | null>(null);
  const [expandRoads, setExpandRoads] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [infoBet, setInfoBet] = useState<BetType | null>(null);
  const [busy, setBusy] = useState(false);
  const [betMsg, setBetMsg] = useState<string | null>(null);
  const [side, setSide] = useState<'roads' | 'tips'>('roads');
  const shoeRef = useRef<HTMLDivElement>(null);
  const { throwChip, layer: chipLayer, delayMs: chipDelay } = useChipThrow();
  const chipRefs: ChipRefs = useRef({});
  const resultRound = useRef<string | null>(null);
  const settledGuestRounds = useRef(new Set<string>());
  const autoConfirmRound = useRef<string | null>(null);
  const preRevealBalRef = useRef<{ roundId: string; balance: number } | null>(null);
  /** Lá đã bay từ shoe ra rồi: đổi giữa lá lật/lá nặn không chia lại lần nữa. */
  const dealtSeen = useRef(new Set<string>());

  // Đồng bộ bàn với server mỗi giây
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const r = await apiGetLiveBaccarat(tableId);
      if (!alive) return;
      if (!r.ok || !r.data) {
        setLoadErr(r.error ?? 'Không kết nối được bàn. Đang thử lại…');
        return;
      }
      setLoadErr(null);
      setState(r.data);
      if (r.data.user) useAuth.getState().applyUserSnapshot(r.data.user);
    };
    void poll();
    const id = setInterval(() => void poll(), 1000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [tableId]);

  const clock = state?.clock;
  const roundId = clock?.roundId ?? '';
  const phase: LivePhase = clock?.phase ?? 'betting';
  const secLeft = clock?.phaseRemainingSec ?? 0;
  const phaseTotal = clock ? (phase === 'betting' ? clock.bettingSec : phase === 'action' ? clock.actionSec : clock.revealSec) : 15;
  const tableType: TableType = state?.def.tableType ?? 'commission';
  const maxBet = state?.def.maxBet ?? 500_000;
  const balance = auth.user ? auth.user.balance : walletBal;
  const coup = state?.currentCoup ?? null;
  const hasCoup = !!coup;

  // Sang ván mới: xoá nháp và trạng thái mở bài
  useEffect(() => {
    setDraftBets({});
    setUndoStack([]);
    setChipClicks(0);
    setOpened(new Set());
    setResultReady(false);
    setBetMsg(null);
    setLocalServerTicket((prev) => (prev && prev.roundId === roundId ? prev : null));
  }, [roundId]);

  // Nếu còn phiếu cược khách từ ván trước chưa tất toán (đổi tab / tải lại trang), đối chiếu kết quả server để trả thưởng
  useEffect(() => {
    if (!roundId || !guestTicket || guestTicket.roundId === roundId) return;
    if (guestTicket.settled) {
      setGuestTicket(null);
      clearGuestTicket(tableId);
      return;
    }
    if (settledGuestRounds.current.has(guestTicket.roundId)) return;
    let alive = true;
    void apiGetLiveRoundResult(tableId, guestTicket.roundId).then((r) => {
      if (!alive || !r.ok || !r.data?.ready || !r.data.coup) return;
      if (settledGuestRounds.current.has(guestTicket.roundId)) return;
      settledGuestRounds.current.add(guestTicket.roundId);
      const s = settleBets(guestTicket.bets, r.data.coup, r.data.tableType ?? tableType);
      if (s.totalReturned > 0) {
        useWallet.getState().adjustBalance(s.totalReturned);
        toast(`Đã cộng ${formatGold(s.totalReturned)} vàng từ ván trước`);
      }
      clearGuestTicket(tableId);
      setGuestTicket(null);
    });
    return () => {
      alive = false;
    };
  }, [roundId, guestTicket, tableId, tableType]);

  // Ghi nhớ số dư trong pha đặt cược (tuyệt đối không ghi đè ở pha action/reveal khi server có thể đã tất toán sớm)
  useEffect(() => {
    if (phase === 'betting' && roundId) {
      preRevealBalRef.current = { roundId, balance };
    }
  }, [phase, roundId, balance]);

  const exists = (k: Key) => !!coup && cardOf(coup, k) !== undefined;
  const fourOpen = FIRST_FOUR.every((k) => opened.has(k));
  // Lá đang nằm trên bàn: 4 lá đầu khi đã chia; lá 3 của Con sau khi 4 lá đầu mở; lá 3 của Cái sau đó.
  const dealt: Key[] = !coup || phase === 'betting' ? [] : FIRST_FOUR.filter(exists);
  if (coup && phase === 'reveal' && fourOpen) {
    if (exists('P2')) dealt.push('P2');
    if (exists('B2') && (!exists('P2') || opened.has('P2'))) dealt.push('B2');
  }
  const allKeys = ORDER.filter(exists);
  const allOpen = phase === 'reveal' && allKeys.length > 0 && allKeys.every((k) => opened.has(k));
  const reduceMotion = useSettings((s) => s.reducedMotion);

  // Chờ lá cuối cùng (kể cả lá thứ 3) lật xong hẳn mới hiện thắng/thua & trả thưởng
  useEffect(() => {
    if (!allOpen) {
      setResultReady(false);
      return;
    }
    if (reduceMotion || secLeft <= 1) {
      setResultReady(true);
      return;
    }
    const waitMs = squeeze ? 260 : 780;
    const t = setTimeout(() => setResultReady(true), waitMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allOpen, roundId, squeeze, reduceMotion]);

  const showResult = allOpen && resultReady;

  const openCard = (k: Key) => setOpened((prev) => (prev.has(k) ? prev : new Set([...prev, k])));
  const openAll = () => setOpened(new Set(allKeys));

  // Tự động: lật lá kế tiếp theo thứ tự chia; lá vừa được chia ra thì chờ nó bay tới rồi mới lật.
  const dealtKey = dealt.join(',');
  useEffect(() => {
    for (const k of dealt) dealtSeen.current.add(`${roundId}${k}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId, dealtKey]);
  const shoeFor = (k: Key) => (dealtSeen.current.has(`${roundId}${k}`) ? undefined : shoeRef);
  // Nhịp như người chia: lá đầu chờ bài bay tới; lá thứ tư (quyết định 2 lá đầu của Cái) và lá bốc thêm
  // được giữ lâu hơn một chút; trước khi lật luôn nhấc nhẹ mép lá.
  const [peekKey, setPeekKey] = useState<Key | null>(null);
  useEffect(() => {
    if (phase !== 'reveal' || !coup || squeeze) return;
    const next = ORDER.find((k) => dealt.includes(k) && !opened.has(k));
    if (!next) return;
    const base: Record<Key, number> = {
      P0: 900,
      B0: 760,
      P1: 820,
      B1: 1050,
      P2: 1500,
      B2: 1500,
    };
    const wait = base[next] + Math.round(Math.random() * 140);
    const lift = setTimeout(() => setPeekKey(next), wait - 340);
    const t = setTimeout(() => {
      playSfx('flip');
      setPeekKey(null);
      openCard(next);
    }, wait);
    return () => {
      clearTimeout(lift);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, hasCoup, squeeze, opened, dealtKey]);

  // Chỉ tự mở hết khi gần hết 20 giây pha mở bài (còn <= 2 giây) — không ép mở sớm khi đang nặn lá thứ 3
  useEffect(() => {
    if (phase !== 'reveal' || !coup) return;
    if (secLeft <= 2) openAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, hasCoup, secLeft]);

  // 3 giây cuối của pha đặt cược: tiếng tích nhẹ mỗi giây
  useEffect(() => {
    if (phase === 'betting' && secLeft > 0 && secLeft <= 3) playSfx('tick');
  }, [phase, secLeft]);

  const serverTicket = useMemo(() => {
    const fromServer = state?.myTickets.find((t) => t.roundId === roundId) ?? null;
    if (fromServer) return fromServer;
    return localServerTicket && localServerTicket.roundId === roundId ? localServerTicket : null;
  }, [state?.myTickets, localServerTicket, roundId]);
  const guestLocked = !!guestTicket && guestTicket.roundId === roundId;
  const locked = !!serverTicket || guestLocked;
  const confirmedBets: Bets = serverTicket ? (serverTicket.bets as Bets) : guestLocked ? guestTicket.bets : {};
  // Chỉ hiển thị phỉnh nháp trong pha đặt cửa; khi đã đóng cược chỉ dùng cược đã chốt thật.
  const activeBets: Bets = locked ? confirmedBets : phase === 'betting' ? draftBets : {};
  const draftStake = totalStake(draftBets);
  const lockedStake = totalStake(confirmedBets);

  // Số dư hiển thị trên thanh đầu bàn:
  // - Pha đặt cửa: trừ ngay số phỉnh nháp đang đặt để nhìn rõ tiền còn lại.
  // - Pha chia bài & mở bài (trước khi lật xong lá cuối): giữ đúng số dư sau chốt cược để không lộ kết quả sớm.
  // - Khi đã mở hết lá cuối (showResult): hiển thị số dư thực tế đã cộng/trừ.
  const shownBalance =
    phase === 'betting'
      ? !locked && draftStake > 0
        ? Math.max(0, balance - draftStake)
        : undefined
      : (phase === 'action' || (phase === 'reveal' && !showResult)) && preRevealBalRef.current?.roundId === roundId
        ? preRevealBalRef.current.balance
        : undefined;

  // Xoá phỉnh nháp chưa chốt nếu pha đặt cửa đã kết thúc
  useEffect(() => {
    if (phase !== 'betting' && !locked && draftStake > 0) {
      setDraftBets({});
      setUndoStack([]);
      setChipClicks(0);
    }
  }, [phase, locked, draftStake]);

  /** Tất tay: hết số vàng còn lại, nhưng không vượt hạn mức ván, hạn mức từng cửa. Làm tròn xuống nghìn. */
  const allInFor = (bet: BetType): number => {
    const L = BACCARAT_CONFIG.limits;
    const staked = totalStake(draftBets);
    const room = Math.min(balance - staked, maxBet - staked);
    const spot = (isMainBet(bet) ? L.mainMax : L.sideMax) - (draftBets[bet] ?? 0);
    return Math.max(0, Math.floor(Math.min(room, spot) / 1000) * 1000);
  };

  const placeDraft = (bet: BetType, el?: HTMLElement) => {
    if (phase !== 'betting') return setBetMsg('Đã hết giờ đặt cửa. Chờ ván sau nhé.');
    if (locked) return setBetMsg('Bạn đã chốt cược ván này.');
    if (chipClicks >= MAX_CHIPS_PER_ROUND) return setBetMsg(`Mỗi ván đặt tối đa ${MAX_CHIPS_PER_ROUND} lần phỉnh.`);
    const amount = chip === 'all' ? allInFor(bet) : chip;
    if (amount <= 0) return setBetMsg('Cửa này đã đặt tới hạn mức, hoặc không còn vàng để đặt thêm.');
    const next: Bets = { ...draftBets, [bet]: (draftBets[bet] ?? 0) + amount };
    if (totalStake(next) > maxBet) return setBetMsg(`Bàn này cược tối đa ${formatGold(maxBet)} vàng mỗi ván.`);
    const err = validateBets(next, balance);
    if (err) return setBetMsg(err);
    setBetMsg(null);
    throwChip(chipEl(chipRefs, chip), el, amount);
    setDraftBets(next);
    setUndoStack((s) => [...s, { bet, amount }]);
    setChipClicks((c) => c + 1);
  };

  const undo = () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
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

  const clear = () => {
    setDraftBets({});
    setUndoStack([]);
    setChipClicks(0);
  };

  const confirmBets = async () => {
    if (draftStake <= 0 || phase !== 'betting' || busy || locked) return;
    if (!auth.user) {
      const currentBal = useWallet.getState().balance;
      if (draftStake > maxBet) {
        setBetMsg(`Bàn này cược tối đa ${formatGold(maxBet)} vàng mỗi ván.`);
        return;
      }
      const err = validateBets(draftBets, currentBal);
      if (err) {
        setBetMsg(err);
        return;
      }
      try {
        useWallet.getState().adjustBalance(-draftStake);
      } catch (e) {
        setBetMsg(e instanceof Error ? e.message : 'Không đủ vàng trong ví.');
        return;
      }
      const nextTicket: GuestLiveTicket<Bets> = {
        tableId,
        roundId,
        bets: { ...draftBets },
        totalStake: draftStake,
        settled: false,
      };
      saveGuestTicket(nextTicket);
      setGuestTicket(nextTicket);
      preRevealBalRef.current = { roundId, balance: useWallet.getState().balance };
      setDraftBets({});
      setUndoStack([]);
      setChipClicks(0);
      setBetMsg(null);
      toast(`Đã chốt cược ${formatGold(draftStake)} vàng`);
      return;
    }
    setBusy(true);
    try {
      const r = await apiPlaceLiveBet(tableId, roundId, draftBets as Record<string, number>);
      if (!r.ok || !r.data) {
        if (r.status === 401) {
          auth.clearStaleSession();
          setBetMsg('Phiên đăng nhập vừa hết hạn. Đăng nhập lại hoặc bấm Chốt cược lần nữa để dùng ví trên máy.');
          return;
        }
        setBetMsg(r.error ?? 'Chưa chốt được cược. Thử lại trước khi hết giờ.');
        return;
      }
      auth.applyUserSnapshot(r.data.user);
      setLocalServerTicket(r.data.ticket);
      preRevealBalRef.current = { roundId, balance: r.data.user.balance };
      setDraftBets({});
      setUndoStack([]);
      setChipClicks(0);
      setBetMsg(null);
      toast(`Đã chốt cược ${formatGold(r.data.ticket.totalStake)} vàng`);
    } finally {
      setBusy(false);
    }
  };

  // Tự động chốt cược khi còn 1 giây cuối nếu người chơi đã đặt phỉnh mà chưa kịp bấm Chốt cược
  useEffect(() => {
    if (phase === 'betting' && secLeft <= 1 && draftStake > 0 && !locked && !busy && roundId && autoConfirmRound.current !== roundId) {
      autoConfirmRound.current = roundId;
      void confirmBets();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, secLeft, draftStake, locked, busy, roundId]);

  const settlement = useMemo(
    () => (showResult && coup && lockedStake > 0 ? settleBets(confirmedBets, coup, tableType) : null),
    [showResult, coup, confirmedBets, lockedStake, tableType],
  );
  const outcomes = useMemo(() => {
    if (!showResult || !coup) return null;
    const map: Partial<Record<BetType, Outcome>> = {};
    for (const b of ALL_BETS) map[b] = betOutcome(b, coup, tableType).outcome;
    return map;
  }, [showResult, coup, tableType]);
  const explanation = useMemo(
    () => (showResult && coup ? explainCoup(coup, tableType, settlement ?? settleBets({}, coup, tableType)) : null),
    [showResult, coup, tableType, settlement],
  );

  // Thanh toán ví ảo chế độ khách đúng 1 lần ngay khi lật xong lá cuối cùng
  useEffect(() => {
    if (!showResult || !coup || !guestLocked || !guestTicket || guestTicket.settled) return;
    if (settledGuestRounds.current.has(roundId)) return;
    settledGuestRounds.current.add(roundId);
    const s = settleBets(guestTicket.bets, coup, tableType);
    if (s.totalReturned > 0) {
      useWallet.getState().adjustBalance(s.totalReturned);
    }
    clearGuestTicket(tableId);
    setGuestTicket({ ...guestTicket, settled: true });
  }, [showResult, coup, guestLocked, guestTicket, roundId, tableId, tableType]);

  // Nếu người chơi rời bàn giữa pha chia/mở bài mà phiếu khách chưa tất toán -> tất toán ngay để không mất vàng
  const handleBack = () => {
    if (guestTicket && !guestTicket.settled && guestTicket.roundId === roundId && coup && !settledGuestRounds.current.has(roundId)) {
      settledGuestRounds.current.add(roundId);
      const s = settleBets(guestTicket.bets, coup, tableType);
      if (s.totalReturned > 0) useWallet.getState().adjustBalance(s.totalReturned);
      clearGuestTicket(tableId);
      setGuestTicket({ ...guestTicket, settled: true });
    }
    go('baccarat-rooms');
  };

  // Âm thanh kết quả: chỉ phát sau khi đã lật xong tất cả lá (kể cả lá thứ 3)
  useEffect(() => {
    if (!showResult || resultRound.current === roundId) return;
    resultRound.current = roundId;
    if (settlement && settlement.net > 0) playSfx('winSoft');
    else if (settlement && settlement.net < 0) playSfx('loseSoft');
  }, [showResult, roundId, settlement]);

  const shown = (p: 'P' | 'B') => (coup ? (p === 'P' ? coup.player : coup.banker).filter((_, i) => opened.has(`${p}${i}` as Key)) : []);
  const pShown = shown('P');
  const bShown = shown('B');

  const history = state?.history ?? [];
  const counts = {
    B: history.filter((h) => h.winner === 'B').length,
    P: history.filter((h) => h.winner === 'P').length,
    T: history.filter((h) => h.winner === 'T').length,
  };
  const streak = (() => {
    const nonTie = history.filter((h) => h.winner !== 'T');
    const last = nonTie[nonTie.length - 1];
    if (!last) return null;
    let n = 0;
    for (let i = nonTie.length - 1; i >= 0 && nonTie[i].winner === last.winner; i--) n++;
    return n >= 2 ? `${last.winner === 'B' ? 'Cái' : 'Con'} đang ra ${n} ván liền (không tính Hòa).` : null;
  })();
  const bankerEdge = tableType === 'noCommission' ? (BET_GUIDES.banker.refEdgeNoCommission ?? BET_GUIDES.banker.refEdge) : BET_GUIDES.banker.refEdge;

  const renderSide = (p: 'P' | 'B') => {
    const keys = ORDER.filter((k) => k[0] === p && dealt.includes(k));
    const won = showResult && coup?.winner === p;
    const isP = p === 'P';
    const shownCards = isP ? pShown : bShown;
    const total = shownCards.length ? handTotal(shownCards) : null;
    const pts = shownCards.map(cardPoint);
    const sum = pts.reduce((x, y) => x + y, 0);
    const drew = keys.includes(`${p}2` as Key);
    const name = isP ? 'Con' : 'Cái';
    return (
      <div
        className={`relative flex min-w-0 flex-col rounded-2xl border p-2.5 sm:p-4 ${isP ? 'border-[#5f86d6]/45 bg-[#1a2c57]/40' : 'border-[#d9624a]/45 bg-[#561810]/40'} ${won ? 'ben-thang' : ''}`}
      >
        <div className="mb-2 flex items-start justify-between gap-2 sm:mb-3">
          <div className="min-w-0">
            <span className={`font-display text-[20px] font-bold leading-none sm:text-[22px] ${isP ? 'text-[#b9ccff]' : 'text-[#ffb9a8]'}`}>{name}</span>
            <p className="mt-1 min-h-[20px] text-[13px] tabular text-trung/85 sm:text-[14px]" aria-live="polite">
              {pts.length === 0 ? '' : pts.length === 1 ? `${pts[0]} điểm` : `${pts.join(' + ')} = ${sum}${sum >= 10 ? `, lấy ${sum % 10}` : ''}`}
            </p>
            {drew && <span className="mt-1 inline-block rounded-full bg-black/35 px-2 py-0.5 text-[12px] font-semibold text-[#f7d98e]">Bốc thêm 1 lá</span>}
          </div>
          <span
            key={total ?? 'none'}
            className={`grid h-11 min-w-11 shrink-0 place-items-center rounded-full px-1.5 font-display text-[24px] font-bold tabular text-white sm:h-14 sm:min-w-14 sm:px-2 sm:text-[30px] ${isP ? 'bg-cham' : 'bg-son'} ${total !== null ? 'diem-nay' : 'opacity-60'}`}
            aria-label={`Điểm ${name}: ${total ?? 'chưa có'}`}
          >
            {total ?? '–'}
          </span>
        </div>
        <div className="hang-bai">
          {phase === 'betting' || !coup
            ? [0, 1].map((i) => <div key={i} className="aspect-[5/7] h-full rounded-[8%] border-2 border-dashed border-line/15" />)
            : keys.map((k) => {
                const c = cardOf(coup, k);
                if (c === undefined) return null;
                const third = k[1] === '2';
                const dealDelay = third ? 0 : FIRST_FOUR.indexOf(k) * 340;
                const isOpen = opened.has(k);
                const tilt = TILT[k];
                if (squeeze && phase === 'reveal' && !isOpen)
                  return (
                    <PeelCard
                      key={`${roundId}${k}`}
                      card={c}
                      sideways={third}
                      fourColor={fourColor}
                      shoe={shoeFor(k)}
                      dealDelay={dealDelay}
                      tilt={tilt}
                      label={`Lá ${Number(k[1]) + 1} của ${name}`}
                      onOpen={() => openCard(k)}
                    />
                  );
                return (
                  <FlipCard
                    key={`${roundId}${k}`}
                    card={c}
                    open={isOpen}
                    peek={peekKey === k}
                    sideways={third}
                    fourColor={fourColor}
                    shoe={shoeFor(k)}
                    dealDelay={dealDelay}
                    tilt={tilt}
                    highlight={won}
                  />
                );
              })}
        </div>
      </div>
    );
  };

  const statusLine = (() => {
    if (!state) return loadErr ?? 'Đang vào bàn…';
    if (phase === 'betting') return locked ? `Đã chốt ${formatGold(lockedStake)} vàng. Chờ chia bài.` : 'Chọn phỉnh, chạm vào cửa muốn đặt rồi bấm Chốt cược.';
    if (phase === 'action') return 'Đang chia bài từ shoe…';
    if (!fourOpen) return squeeze ? 'Kéo lưng từng lá để nặn. Mỗi bên 2 lá; lá thứ ba chỉ chia khi luật bắt bốc.' : 'Đang mở lần lượt từng lá…';
    if (exists('P2') && !opened.has('P2')) return `Con ${handTotal(coup!.player.slice(0, 2))} điểm nên phải bốc thêm 1 lá.`;
    if (exists('B2') && !opened.has('B2')) return `Cái ${handTotal(coup!.banker.slice(0, 2))} điểm, theo luật phải bốc thêm 1 lá.`;
    if (!showResult) return 'Đang mở…';
    return explanation?.headline ?? '';
  })();

  return (
    <div className="giu-toi flex h-full flex-col bg-[radial-gradient(ellipse_at_50%_0%,#2d1712_0%,#140d0b_70%)] text-trung">
      <TableHeader
        onBack={handleBack}
        backLabel="Chọn bàn"
        title={state?.def.name ?? 'Baccarat'}
        meta={clock ? `Ván ${clock.roundInShoe}/${clock.roundsPerShoe}${tableType === 'noCommission' ? ', không hoa hồng' : ', có hoa hồng'}` : undefined}
        phase={state ? <PhasePill phase={phase} sec={secLeft} labels={PHASE_LABELS} /> : null}
        balanceOverride={shownBalance}
        gain={showResult && settlement && settlement.net > 0 ? { key: roundId, net: settlement.net } : null}
        settings={
          <Segmented
            label="Cách mở bài"
            value={squeeze ? 'nan' : 'auto'}
            onChange={(v) => setSettings({ bacSqueeze: v === 'nan' })}
            options={[
              { value: 'auto', label: 'Tự động mở' },
              { value: 'nan', label: 'Tự nặn' },
            ]}
          />
        }
        actions={
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="btn-ghost h-10 w-10 shrink-0 rounded-full text-tro hover:text-trung sm:h-11 sm:w-11"
            aria-label="Luật chơi"
          >
            <Icon name="help" />
          </button>
        }
      />
      <PhaseBar phase={phase} sec={secLeft} total={phaseTotal} />

      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-3 p-3 sm:gap-4 sm:p-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-3 sm:space-y-4">
            {/* Khay chia bài */}
            <section className="tray khay-van relative p-2.5 sm:p-4" aria-label="Khu chia bài">
              <div className="mb-2.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:mb-3 sm:gap-3">
                <div className="min-w-0">
                  <Segmented
                    label="Cách mở bài"
                    value={squeeze ? 'nan' : 'auto'}
                    onChange={(v) => setSettings({ bacSqueeze: v === 'nan' })}
                    options={[
                      { value: 'auto', label: 'Tự động mở', short: 'Tự mở' },
                      { value: 'nan', label: 'Tự nặn' },
                    ]}
                  />
                </div>
                {state ? <CountdownRing phase={phase} sec={secLeft} total={phaseTotal} labels={PHASE_LABELS} /> : <span />}
                {/* Hộp bài (shoe): nơi lá bài bay ra */}
                <div ref={shoeRef} className="relative h-9 w-12 shrink-0 justify-self-end sm:h-12 sm:w-16" aria-hidden="true">
                  <div className="absolute inset-0 rounded-md border border-[#e0b257]/50 bg-[linear-gradient(160deg,#3a2820,#1c1411)] shadow-[0_6px_12px_rgba(0,0,0,0.45)]" />
                  <div className="absolute -top-1.5 left-3 h-8 w-10 -rotate-6 rounded-sm border border-white/40 bg-[repeating-linear-gradient(45deg,#7a2418_0_4px,#5b1a12_4px_8px)]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:gap-4">
                {renderSide('P')}
                {renderSide('B')}
              </div>

              <div className="relative mt-2.5 flex min-h-[48px] flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl bg-black/30 px-3 py-2 sm:mt-3 sm:px-4 sm:py-2.5">
                <p className="min-w-0 flex-1 text-[14px] font-medium text-trung sm:text-[15px]" role="status" aria-live="polite">
                  {statusLine}
                </p>
                {phase === 'reveal' && !allOpen && (
                  <button type="button" onClick={openAll} className="btn-secondary min-h-[44px] rounded-xl px-4 font-semibold">
                    Mở hết
                  </button>
                )}
                {showResult && settlement && (
                  <span className="flex items-center gap-2 text-[15px]">
                    <span className="text-tro">Ván này</span>
                    <Gold value={settlement.net} signed />
                  </span>
                )}
              </div>
            </section>

            {/* Bàn đặt cửa */}
            <section aria-label="Bàn đặt cửa" className="ban-cuoc-bac">
              <BetBoard
                bets={activeBets}
                outcomes={outcomes}
                table={tableType}
                disabled={phase !== 'betting' || locked}
                onPlace={placeDraft}
                onInfo={setInfoBet}
                chipDelay={chipDelay}
              />
            </section>
          </div>

          {/* Bảng cầu & gợi ý */}
          <aside className="surface h-fit min-w-0 p-4" aria-label="Bảng cầu và gợi ý">
            <SubTabs
              value={side}
              onChange={setSide}
              items={[
                { value: 'roads', label: 'Bảng cầu' },
                { value: 'tips', label: 'Gợi ý' },
              ]}
            />
            {side === 'roads' ? (
              <RoadsPanel results={history} ask={ask} onAsk={setAsk} onExpand={() => setExpandRoads(true)} />
            ) : (
              <HonestTips
                facts={[
                  { label: 'Cái', value: counts.B },
                  { label: 'Con', value: counts.P },
                  { label: 'Hòa', value: counts.T },
                ]}
                streak={streak}
                edges={[
                  {
                    label: 'Cái',
                    edge: bankerEdge,
                    best: bankerEdge <= BET_GUIDES.player.refEdge,
                  },
                  {
                    label: 'Con',
                    edge: BET_GUIDES.player.refEdge,
                    best: BET_GUIDES.player.refEdge < bankerEdge,
                  },
                  { label: 'Hòa', edge: BET_GUIDES.tie.refEdge },
                  { label: 'Cửa phụ (đôi, Long Bảo…)', edge: 0.1036 },
                ]}
                note="Định trước số vàng mang vào bàn và dừng khi hết. Chơi cho vui sau giờ học, đừng cố gỡ."
              />
            )}
          </aside>
        </div>
      </div>

      {/* Khay phỉnh */}
      <footer className="z-10 shrink-0 border-t border-line/[0.08] bg-[#160f0c]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 pb-2 sm:px-4">
          <ChipRail
            value={chip}
            onChange={setChip}
            balance={phase === 'betting' && !locked ? Math.max(0, balance - draftStake) : balance}
            refs={chipRefs}
            allInHint={`Tối đa ${shortGold(maxBet)} mỗi ván; cửa chính tối đa ${shortGold(BACCARAT_CONFIG.limits.mainMax)}, cửa phụ ${shortGold(BACCARAT_CONFIG.limits.sideMax)}.`}
          />
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!undoStack.length || phase !== 'betting'}
              onClick={undo}
              className="btn-ghost min-h-[48px] rounded-xl px-3 font-semibold"
              aria-label="Hoàn tác phỉnh vừa đặt"
            >
              <Icon name="undo" size={18} />
              <span className="hidden sm:inline">Hoàn tác</span>
            </button>
            <button
              type="button"
              disabled={!draftStake || phase !== 'betting'}
              onClick={clear}
              className="btn-ghost min-h-[48px] rounded-xl px-3 font-semibold"
            >
              Xoá
            </button>
            <button
              type="button"
              disabled={draftStake === 0 || phase !== 'betting' || busy || locked}
              onClick={() => void confirmBets()}
              className="btn-primary min-h-[50px] rounded-xl px-5 text-[16px] font-bold"
            >
              {busy ? 'Đang chốt…' : locked ? `Đã chốt ${shortGold(lockedStake)}` : draftStake ? `Chốt cược ${shortGold(draftStake)}` : 'Chốt cược'}
            </button>
          </div>
          {(betMsg || !auth.user) && (
            <p className={`w-full pb-1 text-[12px] sm:text-[13px] ${betMsg ? 'font-medium text-son-sang' : 'text-tro'}`} role={betMsg ? 'alert' : undefined}>
              {betMsg ?? 'Đang chơi bằng ví vàng ảo trên máy này (tự động trừ/cộng khi chốt cược). Đăng nhập để đồng bộ nhiều thiết bị.'}
            </p>
          )}
        </div>
      </footer>

      {expandRoads && <RoadsFullModal results={history} ask={ask} onAsk={setAsk} onClose={() => setExpandRoads(false)} />}
      {chipLayer}
      {showResult && coup && (
        <ResultSpotlight
          key={roundId}
          title={coup.winner === 'P' ? 'Con thắng' : coup.winner === 'B' ? 'Cái thắng' : 'Hòa'}
          detail={`Con ${coup.playerTotal}, Cái ${coup.bankerTotal}${coup.natural ? ', bài tự nhiên' : ''}`}
          tone={coup.winner === 'P' ? 'cham' : coup.winner === 'B' ? 'son' : 'ngoc'}
          net={settlement ? settlement.net : null}
        />
      )}
      {showRules && <RulesModal tableType={tableType} onClose={() => setShowRules(false)} />}
      {infoBet && (
        <Dialog title={`Cửa ${BET_LABELS[infoBet]}`} onClose={() => setInfoBet(null)}>
          <div className="space-y-3 text-[15px] leading-relaxed">
            <p>{BET_GUIDES[infoBet].condition}</p>
            <p className="text-tro">
              Trả <b className="text-trung">{payoutLabel(infoBet, tableType)}</b>. {BET_GUIDES[infoBet].note}
            </p>
            <button
              type="button"
              className="btn-secondary min-h-[48px] w-full rounded-xl font-semibold"
              onClick={() => {
                setInfoBet(null);
                setShowRules(true);
              }}
            >
              Xem luật đầy đủ
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
