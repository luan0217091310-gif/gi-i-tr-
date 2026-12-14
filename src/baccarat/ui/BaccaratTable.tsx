import { useEffect, useMemo, useRef, useState } from 'react';
import { useSettings } from '../../store/settingsStore';
import { Segmented } from '../../ui/components/Dialog';
import { formatGold } from '../../ui/format';
import { Gold } from '../../ui/kit/AppShell';
import { type ChipPick, ChipRail, chipEl } from '../../ui/kit/ChipRail';
import { useChipThrow } from '../../ui/kit/ChipThrow';
import { Icon } from '../../ui/kit/Icon';
import { ResultSpotlight, TableHeader } from '../../ui/kit/TableChrome';
import { ALL_BETS, BACCARAT_CONFIG, type BetType, type TableType } from '../engine/baccarat.config';
import { cardPoint, handTotal } from '../engine/cards';
import { type Outcome, betOutcome, totalStake } from '../engine/payouts';
import { explainCoup } from '../explain/explainCoup';
import { useBaccarat } from '../store';
import { BaccaratSettingsControls } from './BaccaratSettingsControls';
import { BaccaratSidebar } from './BaccaratSidebar';
import { BetBoard } from './BetBoard';
import { FlipCard, PeelCard } from './TableCard';

const TABLE_LABEL: Record<TableType, string> = {
  commission: 'Có hoa hồng',
  noCommission: 'Không hoa hồng',
};

const TILT = [-1.4, 1.3, 0.8] as const;

/** Bàn học Baccarat (Solo 8 bộ, giữ luật lá cắt, giải thích chi tiết từng ván) — đồng bộ hệ Sơn mài. */
export function BaccaratTable({
  onLeave,
  onAddGold,
  onRules,
  onBetInfo,
  onExpandRoads,
}: {
  onLeave: () => void;
  onAddGold: () => void;
  onRules: () => void;
  onSettings?: () => void;
  onBetInfo: (bet: BetType) => void;
  onExpandRoads: () => void;
}) {
  const st = useBaccarat();
  const settings = useSettings();
  const { table, phase, revealed, countdown, win, chip, toast } = st;
  const [pick, setPick] = useState<ChipPick>(chip);
  const chipRefs = useRef<Partial<Record<string, HTMLButtonElement | null>>>({});
  const shoeRef = useRef<HTMLDivElement>(null);
  const { throwChip, layer: chipLayer, delayMs: chipDelay } = useChipThrow();

  useEffect(() => {
    if (pick !== 'all' && pick !== chip) setPick(chip);
  }, [chip, pick]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => useBaccarat.setState({ toast: null }), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  const activeRecord = table?.pending?.record ?? table?.history[0] ?? null;
  const shownBets = useMemo(() => {
    if (!table) return {};
    if (phase === 'betting') return table.bets;
    return totalStake(table.bets) > 0 ? table.bets : (table.pending?.record.bets ?? {});
  }, [table, phase]);

  const outcomes = useMemo(() => {
    if (!table || phase !== 'result' || !table.pending) return null;
    const map: Partial<Record<BetType, Outcome>> = {};
    for (const b of ALL_BETS) {
      map[b] = betOutcome(b, table.pending.record.coup, table.tableType).outcome;
    }
    return map;
  }, [table, phase]);

  const explanation = useMemo(
    () => (activeRecord && phase !== 'dealing' ? explainCoup(activeRecord.coup, activeRecord.tableType, activeRecord.settlement) : null),
    [activeRecord, phase],
  );

  if (!table) return null;
  const stake = totalStake(table.bets);
  const busy = phase === 'dealing';
  const remainingGold = Math.max(0, table.tableGold - stake);
  const coup = activeRecord?.coup ?? null;
  const isFreshResult = phase === 'result' && !!table.pending;

  // Map số lá đã mở (revealed) về từng lá của Con & Cái theo đúng thứ tự coup.order
  const pCardSlots: { card: number; orderIdx: number; isOpen: boolean; isSqueeze: boolean }[] = [];
  const bCardSlots: { card: number; orderIdx: number; isOpen: boolean; isSqueeze: boolean }[] = [];
  if (coup) {
    let pi = 0;
    let bi = 0;
    coup.order.forEach((side, idx) => {
      const card = side === 'P' ? coup.player[pi++] : coup.banker[bi++];
      if (card === undefined) return;
      const reached = phase === 'dealing' ? idx < revealed : true;
      if (!reached) return;
      const isSqueeze = phase === 'dealing' && st.squeezeWaiting && idx === revealed - 1;
      const isOpen = phase !== 'dealing' ? true : idx < revealed - (st.squeezeWaiting ? 1 : 0);
      const slot = { card, orderIdx: idx, isOpen, isSqueeze };
      if (side === 'P') pCardSlots.push(slot);
      else bCardSlots.push(slot);
    });
  }

  const handleChipChange = (v: ChipPick) => {
    setPick(v);
    if (v !== 'all') st.setChip(v);
  };

  const allInAmountFor = (bet: BetType): number => {
    const isMain = bet === 'player' || bet === 'banker' || bet === 'tie';
    const curBet = table.bets[bet] ?? 0;
    const capSpot = (isMain ? BACCARAT_CONFIG.limits.mainMax : BACCARAT_CONFIG.limits.sideMax) - curBet;
    const raw = Math.min(remainingGold, Math.max(0, capSpot));
    return Math.floor(raw / 1000) * 1000;
  };

  const handlePlace = (bet: BetType, targetEl: HTMLElement) => {
    if (busy) return;
    const amount = pick === 'all' ? allInAmountFor(bet) : pick;
    if (amount <= 0) {
      st.showToast(remainingGold < BACCARAT_CONFIG.limits.mainMin ? 'Không đủ vàng trên bàn — bấm “+ Thêm vàng”.' : 'Đã đạt giới hạn cược cho cửa này.');
      return;
    }
    const ok = st.place(bet, amount, true);
    if (ok) {
      throwChip(chipEl(chipRefs, pick), targetEl, pick === 'all' ? Math.min(amount, 500_000) : amount);
    }
  };

  const renderSide = (side: 'P' | 'B') => {
    const isP = side === 'P';
    const slots = isP ? pCardSlots : bCardSlots;
    const openCards = slots.filter((s) => s.isOpen).map((s) => s.card);
    const pts = openCards.map(cardPoint);
    const sum = pts.reduce((a, b) => a + b, 0);
    const total = openCards.length ? handTotal(openCards) : null;
    const won = phase !== 'dealing' && coup?.winner === side;
    const drew = slots.length >= 3;
    const name = isP ? 'Con' : 'Cái';
    const isPrevHand = phase === 'betting' && !!coup;

    return (
      <div
        className={`relative flex min-w-0 flex-col rounded-2xl border p-2.5 sm:p-4 ${
          isP ? 'border-[#5f86d6]/45 bg-[#1a2c57]/40' : 'border-[#d9624a]/45 bg-[#561810]/40'
        } ${won && isFreshResult ? 'ben-thang' : ''} ${isPrevHand ? 'opacity-70' : ''}`}
      >
        <div className="mb-2 flex items-start justify-between gap-1.5 sm:mb-3 sm:gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={`font-display text-[19px] font-bold leading-none sm:text-[22px] ${isP ? 'text-[#b9ccff]' : 'text-[#ffb9a8]'}`}>
                {name}
              </span>
              {isPrevHand && <span className="rounded bg-black/40 px-1.5 py-0.5 text-[10px] font-semibold text-tro">Ván trước</span>}
            </div>
            <p className="mt-1 min-h-[18px] truncate text-[12px] tabular text-trung/85 sm:min-h-[20px] sm:text-[14px]" aria-live="polite">
              {pts.length === 0 ? '' : pts.length === 1 ? `${pts[0]} điểm` : `${pts.join(' + ')} = ${sum}${sum >= 10 ? `, lấy ${sum % 10}` : ''}`}
            </p>
            {drew && <span className="mt-1 inline-block rounded-full bg-black/35 px-2 py-0.5 text-[11px] font-semibold text-[#f7d98e]">Bốc thêm 1 lá</span>}
          </div>
          <span
            key={`${activeRecord?.id ?? 'x'}-${total ?? 'none'}`}
            className={`grid h-11 min-w-11 shrink-0 place-items-center rounded-full px-1.5 font-display text-[24px] font-bold tabular text-white sm:h-14 sm:min-w-14 sm:px-2 sm:text-[30px] ${
              isP ? 'bg-cham' : 'bg-son'
            } ${total !== null ? 'diem-nay' : 'opacity-60'}`}
            aria-label={`Điểm ${name}: ${total ?? 'chưa có'}`}
          >
            {total ?? '–'}
          </span>
        </div>

        <div className="flex h-[clamp(62px,16vw,122px)] items-end justify-center gap-1 sm:gap-2">
          {slots.length === 0
            ? [0, 1].map((i) => <div key={i} className="aspect-[5/7] h-full rounded-[8%] border-2 border-dashed border-line/15" />)
            : slots.map((s, idx) => {
                const third = idx === 2;
                const tilt = TILT[idx] ?? 0;
                const key = `${activeRecord?.id ?? 'c'}-${side}-${idx}`;
                if (s.isSqueeze) {
                  return (
                    <PeelCard
                      key={key}
                      card={s.card}
                      sideways={third}
                      fourColor={settings.fourColor}
                      shoe={shoeRef}
                      tilt={tilt}
                      label={`Lá ${idx + 1} của ${name}`}
                      onOpen={st.squeezeReveal}
                    />
                  );
                }
                return (
                  <FlipCard
                    key={key}
                    card={s.card}
                    open={s.isOpen}
                    sideways={third}
                    fourColor={settings.fourColor}
                    shoe={phase === 'dealing' ? shoeRef : undefined}
                    tilt={tilt}
                    highlight={won && isFreshResult}
                  />
                );
              })}
        </div>
      </div>
    );
  };

  const statusLine = (() => {
    if (toast) return toast.text;
    if (phase === 'dealing') return st.squeezeWaiting ? 'Kéo lưng lá bài gần tới mép để nặn mở bài.' : 'Đang chia bài từ hộp 8 bộ…';
    if (isFreshResult && explanation) return explanation.headline;
    if (countdown !== null) return `Tự động chia sau ${countdown} giây…`;
    return stake > 0 ? `Đang đặt ${formatGold(stake)} vàng. Bấm CHIA BÀI khi sẵn sàng.` : 'Chọn phỉnh, chạm cửa muốn đặt rồi bấm CHIA BÀI (có thể bấm chia không đặt để học cầu).';
  })();

  return (
    <div className="giu-toi flex h-full flex-col bg-[radial-gradient(ellipse_at_50%_0%,#2d1712_0%,#140d0b_70%)] text-trung">
      <TableHeader
        onBack={onLeave}
        backLabel="Rời bàn"
        title="Baccarat · Bàn học"
        meta={`${TABLE_LABEL[table.tableType]} · Shoe #${table.shoe.number} · còn ${table.shoe.cards.length - table.shoe.pos} lá`}
        balanceOverride={table.tableGold}
        gain={isFreshResult && win && win.amount > 0 ? { key: String(win.key), net: win.amount } : null}
        settings={
          <div className="space-y-3">
            <Segmented
              label="Cách mở bài"
              value={settings.bacSqueeze ? 'nan' : 'auto'}
              onChange={(v) => settings.set({ bacSqueeze: v === 'nan' })}
              options={[
                { value: 'auto', label: 'Tự động mở' },
                { value: 'nan', label: 'Tự nặn' },
              ]}
            />
            <BaccaratSettingsControls />
          </div>
        }
        actions={
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onAddGold}
              disabled={!st.canAddGold()}
              className="btn-secondary hidden min-h-[40px] rounded-lg px-2.5 text-[13px] font-semibold disabled:opacity-45 sm:inline-flex"
              title={busy ? 'Đang chia bài' : 'Chuyển thêm vàng từ ví vào bàn'}
            >
              + Thêm vàng
            </button>
            <button
              type="button"
              onClick={() => settings.set({ bacExplain: !settings.bacExplain })}
              className={`btn-ghost min-h-[40px] rounded-lg px-2 text-[13px] font-semibold ${settings.bacExplain ? 'text-vang' : 'text-tro'}`}
              title="Bật/tắt hiển thị lợi thế nhà cái ngay trên ô cược"
            >
              {settings.bacExplain ? 'Học: Bật' : 'Học: Tắt'}
            </button>
            <button
              type="button"
              onClick={onRules}
              className="btn-ghost h-11 w-11 shrink-0 rounded-full text-tro hover:text-trung"
              aria-label="Luật Baccarat và lợi thế nhà cái"
            >
              <Icon name="help" />
            </button>
          </div>
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-3 p-3 sm:gap-4 sm:p-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-3">
            {/* Khay chia bài */}
            <section className="tray khay-van relative p-2.5 sm:p-4" aria-label="Khu chia bài">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1 max-w-[260px]">
                  <Segmented
                    label="Cách mở bài"
                    value={settings.bacSqueeze ? 'nan' : 'auto'}
                    onChange={(v) => settings.set({ bacSqueeze: v === 'nan' })}
                    options={[
                      { value: 'auto', label: 'Tự mở' },
                      { value: 'nan', label: 'Tự nặn' },
                    ]}
                  />
                </div>
                <button
                  type="button"
                  onClick={onAddGold}
                  disabled={!st.canAddGold()}
                  className="btn-secondary min-h-[38px] rounded-lg px-2.5 text-[12px] font-semibold disabled:opacity-45 sm:!hidden"
                >
                  + Vàng
                </button>
                {/* Hộp bài (shoe 8 bộ) */}
                <div ref={shoeRef} className="relative h-10 w-14 shrink-0 sm:h-11 sm:w-16" aria-hidden="true">
                  <div className="absolute inset-0 rounded-md border border-[#e0b257]/50 bg-[linear-gradient(160deg,#3a2820,#1c1411)] shadow-[0_6px_12px_rgba(0,0,0,0.45)]" />
                  <div className="absolute -top-1.5 left-2.5 h-7 w-9 -rotate-6 rounded-sm border border-white/40 bg-[repeating-linear-gradient(45deg,#7a2418_0_4px,#5b1a12_4px_8px)]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                {renderSide('P')}
                {renderSide('B')}
              </div>

              <div className="relative mt-2.5 flex min-h-[44px] flex-wrap items-center justify-between gap-2 rounded-xl bg-black/30 px-3 py-2 sm:px-4">
                <p className="text-[14px] font-medium text-trung" role="status" aria-live="polite">
                  {statusLine}
                </p>
                <div className="flex items-center gap-2">
                  {phase === 'dealing' && (
                    <button type="button" onClick={st.revealAll} className="btn-secondary min-h-[40px] rounded-xl px-3.5 text-[14px] font-semibold">
                      Mở hết
                    </button>
                  )}
                  {activeRecord && phase !== 'dealing' && (
                    <button
                      type="button"
                      onClick={() => st.setViewing(activeRecord)}
                      className="btn-ghost min-h-[40px] rounded-xl px-3 text-[13px] font-semibold text-vang hover:text-trung"
                    >
                      <Icon name="info" size={16} />
                      Giải thích ván này
                    </button>
                  )}
                  {isFreshResult && win && (
                    <span className="flex items-center gap-1.5 text-[14px]">
                      <span className="text-tro">Ván này</span>
                      <Gold value={win.amount} signed size="sm" />
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* Bàn đặt cửa — cân chiều cao để thấy trọn cả 3 cửa chính + hàng cửa phụ ở 1440×900 */}
            <section aria-label="Bàn đặt cửa" className="min-h-[260px] lg:h-[clamp(250px,31vh,315px)]">
              <BetBoard
                bets={shownBets}
                outcomes={outcomes}
                table={table.tableType}
                disabled={busy}
                onPlace={handlePlace}
                onInfo={onBetInfo}
                chipDelay={chipDelay}
              />
            </section>
          </div>

          <aside className="min-w-0 lg:h-[calc(100dvh-164px)] lg:max-h-[680px]">
            <BaccaratSidebar
              table={table}
              ask={st.ask}
              onAsk={st.setAsk}
              onExpandRoads={onExpandRoads}
              onSelectCoup={st.setViewing}
            />
          </aside>
        </div>
      </div>

      {/* Thanh phỉnh + hành động */}
      <footer className="giu-toi z-20 shrink-0 border-t border-line/[0.08] bg-[#160f0c]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-2.5 py-2 sm:px-4">
          <ChipRail
            value={pick}
            onChange={handleChipChange}
            balance={remainingGold}
            refs={chipRefs}
            allInHint="Đặt hết vàng còn lại trên bàn theo hạn mức cửa"
          />
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              disabled={busy || stake === 0}
              onClick={st.undo}
              className="btn-ghost min-h-[44px] rounded-xl px-2.5 text-[14px] font-semibold text-tro hover:text-trung disabled:opacity-40"
              aria-label="Hoàn tác"
            >
              <Icon name="undo" size={18} />
              <span className="hidden sm:inline">Hoàn tác</span>
            </button>
            <button
              type="button"
              disabled={busy || stake === 0}
              onClick={st.clear}
              className="btn-ghost min-h-[44px] rounded-xl px-2.5 text-[14px] font-semibold text-tro hover:text-trung disabled:opacity-40"
            >
              Xoá
            </button>
            <button
              type="button"
              disabled={busy || !table.lastBets}
              onClick={st.rebet}
              className="btn-secondary min-h-[44px] rounded-xl px-3 text-[13px] font-semibold disabled:opacity-40"
            >
              Cược lại
            </button>
            <button
              type="button"
              disabled={busy || stake === 0}
              onClick={st.double}
              className="btn-secondary min-h-[44px] rounded-xl px-3 text-[13px] font-bold disabled:opacity-40"
            >
              ×2
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={st.dealNow}
              className="btn-primary min-h-[46px] rounded-xl px-5 text-[16px] font-bold disabled:opacity-50"
            >
              {busy ? 'Đang chia…' : 'Chia bài'}
            </button>
          </div>
        </div>
      </footer>

      {chipLayer}
      {isFreshResult && coup && (
        <ResultSpotlight
          key={activeRecord?.id ?? 'res'}
          title={coup.winner === 'P' ? 'Con thắng' : coup.winner === 'B' ? 'Cái thắng' : 'Hòa'}
          detail={`Con ${coup.playerTotal}, Cái ${coup.bankerTotal}${coup.natural ? ', bài tự nhiên' : ''}`}
          tone={coup.winner === 'P' ? 'cham' : coup.winner === 'B' ? 'son' : 'ngoc'}
          net={win ? win.amount : null}
        />
      )}
    </div>
  );
}
