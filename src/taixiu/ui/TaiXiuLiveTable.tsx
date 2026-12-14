import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LiveBetTicket } from '../../../server/db';
import type { LiveTaiXiuState } from '../../../server/liveTables';
import { apiGetLiveTaiXiu, apiPlaceLiveBet } from '../../api/client';
import { playSfx } from '../../audio/sound';
import { useAuth } from '../../auth/authStore';
import { MAX_CHIPS_PER_ROUND } from '../../shared/vip';
import { useApp } from '../../store/appStore';
import { useSettings } from '../../store/settingsStore';
import { Dialog, Segmented } from '../../ui/components/Dialog';
import { formatGold, shortGold } from '../../ui/format';
import { Gold } from '../../ui/kit/AppShell';
import { useChipThrow } from '../../ui/kit/ChipThrow';
import { type ChipPick, ChipRail, type ChipRefs, chipEl } from '../../ui/kit/ChipRail';
import { Icon } from '../../ui/kit/Icon';
import { CountdownRing, type LivePhase, PhaseBar, PhasePill, ResultSpotlight, TableHeader } from '../../ui/kit/TableChrome';
import { toast } from '../../ui/kit/Toast';
import { useWallet } from '../../wallet/walletStore';
import { TAIXIU_CONFIG, type TaiXiuBetType } from '../engine/taixiu.config';
import { type TaiXiuBets, settleTaiXiu, taiXiuTotalStake, validateTaiXiuBets } from '../engine/taixiu';
import { DiceBowl } from './DiceBowl';
import { TaiXiuBoard } from './TaiXiuBoard';
import { TaiXiuInsights } from './TaiXiuInsights';

const NAME = { tai: 'Tài', xiu: 'Xỉu', triple: 'Bão' } as const;
const TX_PHASE = {
  betting: 'Đặt cửa',
  action: 'Lắc bát',
  reveal: 'Mở bát',
} as const;

/**
 * Bàn Tài Xỉu chung trên server: 15 giây đặt cửa (bát úp) → 3 giây lắc → 20 giây mở bát.
 * Bát tự mở sau 1 giây, hoặc người chơi tự kéo nắp (chế độ tự nặn bát).
 */
export function TaiXiuLiveTable({ tableId }: { tableId: string }) {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const walletBal = useWallet((w) => w.balance);
  const manual = useSettings((s) => s.txManual);
  const setSettings = useSettings((s) => s.set);

  const [state, setState] = useState<(LiveTaiXiuState & { myTickets: LiveBetTicket[] }) | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [chip, setChip] = useState<ChipPick>(10_000);
  const [draftBets, setDraftBets] = useState<TaiXiuBets>({});
  const [chipClicks, setChipClicks] = useState(0);
  const [undoStack, setUndoStack] = useState<{ bet: TaiXiuBetType; amount: number }[]>([]);
  const [guestConfirmed, setGuestConfirmed] = useState<{
    roundId: string;
    bets: TaiXiuBets;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [betMsg, setBetMsg] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [openedRound, setOpenedRound] = useState<string>('');
  const { throwChip, layer: chipLayer, delayMs: chipDelay } = useChipThrow();
  const chipRefs: ChipRefs = useRef({});

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const r = await apiGetLiveTaiXiu(tableId);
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
  const maxBet = state?.def.maxBet ?? TAIXIU_CONFIG.limits.maxBet;
  const balance = auth.user ? auth.user.balance : walletBal;
  const roll = state?.currentRoll ?? null;

  useEffect(() => {
    setDraftBets({});
    setUndoStack([]);
    setChipClicks(0);
    setBetMsg(null);
  }, [roundId]);

  useEffect(() => {
    if (phase === 'betting' && secLeft > 0 && secLeft <= 3) playSfx('tick');
  }, [phase, secLeft]);

  const serverTicket = useMemo(() => state?.myTickets.find((t) => t.roundId === roundId) ?? null, [state?.myTickets, roundId]);
  const guestLocked = !!guestConfirmed && guestConfirmed.roundId === roundId;
  const locked = !!serverTicket || guestLocked;
  const shownBets: TaiXiuBets = serverTicket ? (serverTicket.bets as TaiXiuBets) : guestLocked ? guestConfirmed.bets : draftBets;
  const draftStake = taiXiuTotalStake(draftBets);
  const lockedStake = taiXiuTotalStake(shownBets);
  const revealed = phase === 'reveal' && openedRound === roundId && !!roll;
  const settlement = revealed && roll && lockedStake > 0 ? settleTaiXiu(shownBets, roll) : null;

  const onOpened = useCallback(() => setOpenedRound(roundId), [roundId]);

  // Âm thanh kết quả một lần mỗi phiên
  useEffect(() => {
    if (!revealed || !settlement) return;
    if (settlement.net > 0) playSfx('winSoft');
    else if (settlement.net < 0) playSfx('loseSoft');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed]);

  /** Tất tay: hết số vàng còn lại, không vượt hạn mức mỗi cửa. Làm tròn xuống nghìn. */
  const allInFor = (bet: TaiXiuBetType): number => {
    const room = balance - taiXiuTotalStake(draftBets);
    const spot = maxBet - (draftBets[bet] ?? 0);
    return Math.max(0, Math.floor(Math.min(room, spot) / 1000) * 1000);
  };

  const addBet = (bet: TaiXiuBetType, el?: HTMLElement) => {
    if (phase !== 'betting') return setBetMsg('Bát đã đóng. Chờ phiên sau nhé.');
    if (locked) return setBetMsg('Bạn đã chốt cược phiên này.');
    if (chipClicks >= MAX_CHIPS_PER_ROUND) return setBetMsg(`Mỗi phiên đặt tối đa ${MAX_CHIPS_PER_ROUND} lần phỉnh.`);
    const amount = chip === 'all' ? allInFor(bet) : chip;
    if (amount <= 0) return setBetMsg('Cửa này đã đặt tới hạn mức, hoặc không còn vàng để đặt thêm.');
    const next: TaiXiuBets = {
      ...draftBets,
      [bet]: (draftBets[bet] ?? 0) + amount,
    };
    const err = validateTaiXiuBets(next, balance, maxBet);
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

  const confirmBets = async () => {
    if (draftStake <= 0 || phase !== 'betting' || busy) return;
    if (!auth.user) {
      setGuestConfirmed({ roundId, bets: { ...draftBets } });
      toast(`Đã chốt ${formatGold(draftStake)} vàng chơi thử`);
      return;
    }
    setBusy(true);
    try {
      const r = await apiPlaceLiveBet(tableId, roundId, draftBets as Record<string, number>);
      if (!r.ok || !r.data) {
        setBetMsg(r.error ?? 'Chưa chốt được cược. Thử lại trước khi bát đóng.');
        return;
      }
      auth.applyUserSnapshot(r.data.user);
      setDraftBets({});
      setUndoStack([]);
      toast(`Đã chốt cược ${formatGold(r.data.ticket.totalStake)} vàng`);
    } finally {
      setBusy(false);
    }
  };

  const status = (() => {
    if (!state) return loadErr ?? 'Đang vào bàn…';
    if (phase === 'betting') return locked ? `Đã chốt ${formatGold(lockedStake)} vàng. Chờ lắc bát.` : 'Chọn phỉnh, chạm vào cửa muốn đặt rồi bấm Chốt cược.';
    if (phase === 'action') return 'Bát đã đóng, đang lắc…';
    if (!revealed) return manual ? 'Kéo nắp bát ra để xem xúc xắc.' : 'Đang mở bát…';
    return null;
  })();

  return (
    <div className="giu-toi flex h-full flex-col bg-[radial-gradient(ellipse_at_50%_0%,#2d1712_0%,#140d0b_70%)] text-trung">
      <TableHeader
        onBack={() => go('taixiu-rooms')}
        backLabel="Chọn bàn"
        title={state?.def.name ?? 'Tài Xỉu'}
        meta={clock ? `Phiên ${clock.roundInShoe}/${clock.roundsPerShoe}` : undefined}
        phase={state ? <PhasePill phase={phase} sec={secLeft} labels={TX_PHASE} /> : null}
        gain={revealed && settlement && settlement.net > 0 ? { key: roundId, net: settlement.net } : null}
        settings={
          <Segmented
            label="Cách mở bát"
            value={manual ? 'tay' : 'auto'}
            onChange={(v) => setSettings({ txManual: v === 'tay' })}
            options={[
              { value: 'auto', label: 'Bát tự mở' },
              { value: 'tay', label: 'Tự nặn bát' },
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
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-3 p-3 sm:gap-4 sm:p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-3 sm:space-y-4">
            <section className="tray khay-van relative p-3 sm:p-5" aria-label="Bát xúc xắc">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                <div className="min-w-0">
                  <Segmented
                    label="Cách mở bát"
                    value={manual ? 'tay' : 'auto'}
                    onChange={(v) => setSettings({ txManual: v === 'tay' })}
                    options={[
                      { value: 'auto', label: 'Bát tự mở' },
                      { value: 'tay', label: 'Tự nặn bát' },
                    ]}
                  />
                </div>
                {state && phase !== 'betting' && !revealed && <CountdownRing phase={phase} sec={secLeft} total={phaseTotal} labels={TX_PHASE} />}
                {revealed && roll && (
                  <div className="flex items-baseline gap-2" aria-live="polite">
                    <span className="text-[15px] text-tro">{roll.dice.join(' + ')} =</span>
                    <span className="font-display text-[clamp(26px,7vw,34px)] font-bold leading-none tabular text-trung">{roll.total}</span>
                    <span
                      className={`rounded-full px-3 py-1 font-display text-[20px] font-bold leading-none ${
                        roll.outcome === 'tai' ? 'bg-son text-white' : roll.outcome === 'xiu' ? 'bg-cham text-white' : 'bg-ngoc text-white'
                      }`}
                    >
                      {NAME[roll.outcome]}
                    </span>
                  </div>
                )}
              </div>

              <div className="py-1 sm:py-2">
                <DiceBowl phase={phase} secLeft={secLeft} roundId={roundId} roll={roll} manual={manual} onOpened={onOpened} />
              </div>

              <div className="relative mt-2 flex min-h-[48px] flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-black/30 px-3 py-2 sm:px-4 sm:py-2.5">
                <p className="min-w-0 flex-1 text-[14px] font-medium text-trung sm:text-[15px]" role="status" aria-live="polite">
                  {status ??
                    (settlement
                      ? settlement.net > 0
                        ? 'Bạn thắng phiên này.'
                        : settlement.net < 0
                          ? 'Phiên này chưa may.'
                          : 'Hoà vốn phiên này.'
                      : 'Bạn không đặt phiên này.')}
                </p>
                {settlement && <Gold value={settlement.net} signed />}
              </div>
            </section>

            <section aria-label="Bàn đặt cửa">
              <TaiXiuBoard bets={shownBets} roll={revealed ? roll : null} disabled={phase !== 'betting' || locked} onPlace={addBet} chipDelay={chipDelay} />
            </section>
          </div>

          <aside className="surface h-fit min-w-0 p-4" aria-label="Bảng cầu, biểu đồ và gợi ý">
            <TaiXiuInsights history={state?.history ?? []} />
          </aside>
        </div>
      </div>

      <footer className="z-10 shrink-0 border-t border-line/[0.08] bg-[#160f0c]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 pb-2 sm:px-4">
          <ChipRail
            value={chip}
            onChange={setChip}
            balance={balance}
            refs={chipRefs}
            allInHint={`Mỗi cửa tối đa ${shortGold(maxBet)}.`}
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
              onClick={() => {
                setDraftBets({});
                setUndoStack([]);
                setChipClicks(0);
              }}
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
              {betMsg ?? 'Bạn đang chơi thử: cược không trừ ví. Đăng nhập để chơi bằng ví của mình.'}
            </p>
          )}
        </div>
      </footer>

      {chipLayer}
      {revealed && roll && (
        <ResultSpotlight
          key={roundId}
          title={`${NAME[roll.outcome]} ${roll.total}`}
          detail={roll.outcome === 'triple' ? `Ba con ${roll.dice[0]}: Tài, Xỉu, Chẵn, Lẻ đều thua` : `${roll.dice.join(' + ')} = ${roll.total}`}
          tone={roll.outcome === 'tai' ? 'son' : roll.outcome === 'xiu' ? 'cham' : 'ngoc'}
          net={settlement ? settlement.net : null}
        />
      )}
      {showRules && (
        <Dialog title="Luật Tài Xỉu" onClose={() => setShowRules(false)}>
          <div className="space-y-3 text-[15px] leading-relaxed">
            <p>Ba viên xúc xắc được lắc trong bát. Bạn đặt cửa trong 15 giây khi bát còn úp.</p>
            <ul className="list-disc space-y-1.5 pl-5 text-tro">
              <li>
                <b className="text-trung">Tài</b>: tổng 11 đến 17. <b className="text-trung">Xỉu</b>: tổng 4 đến 10. Trả 1:1. Không đặt cả hai cùng phiên.
              </li>
              <li>
                <b className="text-trung">Chẵn / Lẻ</b>: theo tổng điểm, trả 1:1.
              </li>
              <li>
                <b className="text-trung">Bão</b>: ba viên giống nhau, trả 30:1. Khi ra Bão, các cửa Tài, Xỉu, Chẵn, Lẻ đều thua.
              </li>
              <li>
                <b className="text-trung">Tổng điểm</b>: đoán đúng tổng, trả từ 6:1 tới 60:1.
              </li>
              <li>
                <b className="text-trung">Mặt</b>: mặt bạn chọn xuất hiện ở 1 viên trả 1:1, 2 viên 2:1, 3 viên 3:1.
              </li>
            </ul>
            <p className="text-tro">Vàng là vàng ảo, không nạp, không rút, không đổi ra tiền.</p>
          </div>
        </Dialog>
      )}
    </div>
  );
}
