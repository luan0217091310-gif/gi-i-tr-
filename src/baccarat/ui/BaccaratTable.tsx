import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo } from 'react';
import { useSettings } from '../../store/settingsStore';
import { Confetti } from '../../ui/components/Confetti';
import { formatGold } from '../../ui/format';
import { ALL_BETS, type BetType, type TableType } from '../engine/baccarat.config';
import { type Outcome, betOutcome, totalStake } from '../engine/payouts';
import { useBaccarat } from '../store';
import { BaccaratSidebar } from './BaccaratSidebar';
import { BetBoard } from './BetBoard';
import { ChipRack } from './ChipRack';
import { DealArea } from './DealArea';

const TABLE_LABEL: Record<TableType, string> = {
  commission: 'Có hoa hồng',
  noCommission: 'Không hoa hồng',
};

export function BaccaratTable({
  onLeave,
  onAddGold,
  onRules,
  onSettings,
  onBetInfo,
  onExpandRoads,
}: {
  onLeave: () => void;
  onAddGold: () => void;
  onRules: () => void;
  onSettings: () => void;
  onBetInfo: (bet: BetType) => void;
  onExpandRoads: () => void;
}) {
  const st = useBaccarat();
  const settings = useSettings();
  const { table, phase, revealed, countdown, win, chip, toast } = st;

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

  if (!table) return null;
  const stake = totalStake(table.bets);
  const busy = phase === 'dealing';

  return (
    <div className="frame select-none bg-[radial-gradient(ellipse_at_center,#2a1216_0%,#120508_100%)]">
      {/* Mặt bàn nỉ viền gỗ */}
      <div className="felt felt-noise wood-rim absolute inset-x-[1cqw] bottom-[15.5cqh] top-[11.5cqh] rounded-[3.5cqh]" />

      {/* Thanh trên */}
      <header className="absolute inset-x-0 top-0 z-30 flex h-[11cqh] min-h-[38px] items-center justify-between gap-[1cqw] bg-black/35 px-[1.2cqw]">
        <div className="flex min-w-0 items-center gap-[1cqw]">
          <button type="button" onClick={onLeave} className="btn-secondary h-[8.5cqh] min-h-[34px] shrink-0 rounded-lg px-[1.2cqw] text-[max(11px,2.2cqh)] font-bold">
            ← Rời bàn
          </button>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[max(13px,2.7cqh)] font-extrabold text-amber-300 text-shadow">Baccarat</span>
              <span className="hidden rounded-full bg-amber-400/20 px-2 py-0.5 text-[max(10px,1.7cqh)] font-bold text-amber-200 sm:inline-block">
                {TABLE_LABEL[table.tableType]}
              </span>
            </div>
            <div className="truncate text-[max(9px,1.6cqh)] text-white/60">Trò chơi giải trí – vàng ảo không có giá trị quy đổi.</div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-[0.8cqw] text-[max(11px,2.2cqh)]">
          <span className="rounded-full bg-black/55 px-[1.1cqw] py-[0.4cqh]">
            Vàng <b className="text-amber-300">{formatGold(table.tableGold)}</b>
          </span>
          <button
            type="button"
            onClick={onAddGold}
            disabled={!st.canAddGold()}
            title={busy ? 'Đang chia bài' : 'Chuyển vàng từ ví vào bàn'}
            className="btn-secondary h-[8.5cqh] min-h-[34px] rounded-lg px-[1cqw] text-[max(11px,2.1cqh)] font-bold"
          >
            + Thêm vàng
          </button>
          <button
            type="button"
            onClick={() => settings.set({ music: !settings.music })}
            className={`btn-secondary grid h-[8.5cqh] min-h-[34px] w-[8.5cqh] min-w-[34px] place-items-center rounded-lg text-[max(13px,2.5cqh)] ${settings.music ? 'ring-1 ring-amber-300' : 'opacity-65'}`}
            aria-label={settings.music ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
            title={settings.music ? 'Nhạc nền: Bật' : 'Nhạc nền: Tắt'}
          >
            🎵
          </button>
          <button
            type="button"
            onClick={() => settings.set({ sound: !settings.sound })}
            className="btn-secondary grid h-[8.5cqh] min-h-[34px] w-[8.5cqh] min-w-[34px] place-items-center rounded-lg text-[max(13px,2.5cqh)]"
            aria-label={settings.sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
            title={settings.sound ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}
          >
            {settings.sound ? '🔊' : '🔇'}
          </button>
          <button
            type="button"
            onClick={() => settings.set({ bacExplain: !settings.bacExplain })}
            className={`btn-secondary h-[8.5cqh] min-h-[34px] rounded-lg px-[1cqw] text-[max(11px,2cqh)] font-bold ${settings.bacExplain ? 'ring-2 ring-amber-300 text-amber-200' : 'opacity-75'}`}
            title="Bật/tắt giải thích luật & lợi thế nhà cái ngay trên bàn"
          >
            {settings.bacExplain ? 'Học: Bật' : 'Học: Tắt'}
          </button>
          <button
            type="button"
            onClick={onRules}
            className="btn-secondary grid h-[8.5cqh] min-h-[34px] w-[8.5cqh] min-w-[34px] place-items-center rounded-lg text-[max(13px,2.5cqh)] font-extrabold"
            aria-label="Luật chơi và trả thưởng"
            title="Luật chơi Baccarat"
          >
            ?
          </button>
          <button
            type="button"
            onClick={onSettings}
            className="btn-secondary grid h-[8.5cqh] min-h-[34px] w-[8.5cqh] min-w-[34px] place-items-center rounded-lg text-[max(13px,2.5cqh)]"
            aria-label="Cài đặt Baccarat"
            title="Cài đặt Baccarat"
          >
            ⚙
          </button>
        </div>
      </header>

      {/* Thân bàn: Khu chia + Bàn cược bên trái; Lịch sử / Shoe bên phải */}
      <div className="absolute inset-x-[2.2cqw] bottom-[17cqh] top-[13cqh] z-20 flex gap-[1.2cqw]">
        <div className="flex min-w-0 flex-1 flex-col gap-[1cqh]">
          <div className="h-[31cqh] shrink-0">
            <DealArea
              record={activeRecord}
              revealed={revealed}
              squeezeWaiting={st.squeezeWaiting}
              phase={phase}
              countdown={countdown}
              win={win}
              onSkip={st.revealAll}
              onSqueezeReveal={st.squeezeReveal}
              onExplain={st.setViewing}
            />
          </div>
          <div className="min-h-0 flex-1">
            <BetBoard
              bets={shownBets}
              outcomes={outcomes}
              table={table.tableType}
              disabled={busy}
              onPlace={st.place}
              onInfo={onBetInfo}
            />
          </div>
        </div>

        <aside className="hidden w-[27cqw] min-w-[175px] shrink-0 sm:block">
          <BaccaratSidebar
            table={table}
            ask={st.ask}
            onAsk={st.setAsk}
            onExpandRoads={onExpandRoads}
            onSelectCoup={st.setViewing}
          />
        </aside>
      </div>

      {/* Khay chip + Nút chia bài */}
      <div className="absolute inset-x-[1.2cqw] bottom-[1cqh] z-30 h-[14cqh] min-h-[48px] rounded-2xl border border-amber-300/25 bg-black/55 px-[1.2cqw] py-[0.6cqh]">
        <ChipRack
          tableGold={table.tableGold}
          stake={stake}
          chip={chip}
          busy={busy}
          canRebet={!!table.lastBets}
          onChip={st.setChip}
          onUndo={st.undo}
          onClear={st.clear}
          onRebet={st.rebet}
          onDouble={st.double}
          onDeal={st.dealNow}
        />
      </div>

      {phase === 'result' && win && win.amount > 0 && <Confetti key={`cf-${win.key}`} count={22} />}

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute left-1/2 top-[12.5cqh] z-50 max-w-[80cqw] -translate-x-1/2 rounded-xl bg-black/85 px-[2cqw] py-[0.8cqh] text-center text-[max(12px,2.2cqh)] font-semibold text-amber-100 ring-1 ring-amber-300/40"
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
