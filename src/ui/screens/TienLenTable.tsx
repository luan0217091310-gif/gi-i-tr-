import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { analyzeHand } from '../../ai/handAnalyzer';
import { playSfx } from '../../audio/sound';
import { getAlerts } from '../../coach/alerts';
import { type CoachHint, computeHint } from '../../coach/hint';
import { GRADE_LABELS } from '../../coach/moveRating';
import { parseCombo } from '../../engine/combos';
import { currentTop, validateMove } from '../../engine/game';
import { legalPlays, toPlayerView } from '../../engine/view';
import { useApp } from '../../store/appStore';
import { type SeatPos, seatPositions, useTienLen } from '../../store/gameStore';
import { useSettings } from '../../store/settingsStore';
import { ActionBar } from '../components/ActionBar';
import { CardBack } from '../components/Card';
import { CoachPanel, type CoachTab } from '../components/CoachPanel';
import { Confetti } from '../components/Confetti';
import { Dialog } from '../components/Dialog';
import { Hand } from '../components/Hand';
import { PlayArea } from '../components/PlayArea';
import { ResultModal } from '../components/ResultModal';
import { Seat } from '../components/Seat';
import { TienLenRulesModal } from '../components/TienLenRulesModal';
import { TienLenSettingsControls } from '../components/TienLenSettingsControls';
import { formatGold, shortGold } from '../format';
import { Gold } from '../kit/AppShell';
import { Icon } from '../kit/Icon';
import { ResultSpotlight } from '../kit/TableChrome';
import { useSecondsLeft } from '../components/Seat';

const SEAT_STYLE: Record<SeatPos, React.CSSProperties> = {
  top: { left: '50%', top: '12.5cqh', transform: 'translateX(-50%)' },
  left: { left: '2cqw', top: '33cqh' },
  right: { right: '2cqw', top: '33cqh' },
  bottom: { left: '1.5cqw', bottom: '3cqh' },
};

const SEAT_CENTER: Record<SeatPos, { x: string; y: string }> = {
  bottom: { x: '7cqw', y: '85cqh' },
  left: { x: '8cqw', y: '41cqh' },
  top: { x: '50cqw', y: '20cqh' },
  right: { x: '92cqw', y: '41cqh' },
};

const EMOJIS = ['🌹', '❤️', '🍅', '👏', '🔥'];

/** Bảng báo lượt: đang tới ai, còn bao nhiêu giây, hết giờ thì sao. */
function TurnBanner({ name, isMe, deadline, total, leading }: { name: string; isMe: boolean; deadline: number | null; total: number; leading: boolean }) {
  const sec = useSecondsLeft(deadline);
  const frac = Math.min(1, sec / total);
  const urgent = sec <= 5;
  const color = frac > 0.5 ? '#7cc7a8' : frac > 0.25 ? '#e9bf63' : '#e2553a';
  return (
    <div className="pointer-events-none absolute left-[15cqw] top-[14.5cqh] z-30 w-[24cqw] min-w-[180px] rounded-[2cqh] bg-black/70 px-[1.4cqw] py-[1.1cqh] shadow-lg ring-1 ring-[#fde7a6]/35">
      <div className="flex items-end justify-between gap-[1cqw]">
        <div className="min-w-0">
          <div className="text-[1.9cqh] text-[#cbbfb2]">Đang tới lượt</div>
          <div className="truncate font-display text-[3.4cqh] font-bold leading-[1.1] text-[#fff3cf]">{isMe ? 'Bạn' : name}</div>
        </div>
        <div className={`shrink-0 font-display text-[5cqh] font-bold leading-none tabular ${urgent ? 'dong-ho-gap' : ''}`} style={{ color }} role="timer" aria-label={`Còn ${Math.ceil(sec)} giây`}>
          {Math.ceil(sec)}
          <span className="ml-[0.3cqw] text-[2cqh] font-semibold text-[#cbbfb2]">giây</span>
        </div>
      </div>
      <div className="mt-[0.8cqh] h-[0.9cqh] overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${frac * 100}%`, background: color, transition: 'width 200ms linear' }} />
      </div>
      <div className="mt-[0.6cqh] text-[1.8cqh] leading-snug text-[#cbbfb2]">
        {isMe ? (leading ? 'Bạn đi đầu vòng: hết giờ tự đánh lá nhỏ nhất.' : 'Hết giờ sẽ tự bỏ lượt.') : 'Hết giờ cũng tự bỏ lượt.'}
      </div>
    </div>
  );
}

export function TienLenTable({ onLeave, onAddGold }: { onLeave: () => void; onAddGold: () => void }) {
  const st = useTienLen();
  const settings = useSettings();
  const go = useApp((a) => a.go);
  const { game, seats, config } = st;
  const positions = seatPositions(seats.length);
  const names = seats.map((s) => (s.isHuman ? 'Bạn' : s.name));

  const [showRules, setShowRules] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [panelTab, setPanelTab] = useState<CoachTab>('hint');
  const [hint, setHint] = useState<CoachHint | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [showRatingBanner, setShowRatingBanner] = useState(false);
  const [emojiTarget, setEmojiTarget] = useState<number | null>(null);
  const lastTickSec = useRef<number>(-1);

  useEffect(() => {
    setHint(null);
  }, [game?.moveCount, game?.seed]);

  useEffect(() => {
    if (!st.lastMoveRating) return;
    setShowRatingBanner(true);
    const id = setTimeout(() => setShowRatingBanner(false), 3600);
    return () => clearTimeout(id);
  }, [st.lastMoveRating]);

  useEffect(() => {
    if (!st.toast) return;
    const id = setTimeout(() => useTienLen.setState({ toast: null }), 2200);
    return () => clearTimeout(id);
  }, [st.toast]);

  // Tiếng tick cảnh báo khi sắp hết giờ (≤ 4 giây)
  useEffect(() => {
    if (!game || game.phase !== 'playing' || game.turn !== 0 || !st.deadline) {
      lastTickSec.current = -1;
      return;
    }
    const id = setInterval(() => {
      const rem = Math.ceil((st.deadline! - Date.now()) / 1000);
      if (rem >= 1 && rem <= 4 && rem !== lastTickSec.current) {
        lastTickSec.current = rem;
        playSfx('tick');
      }
    }, 200);
    return () => clearInterval(id);
  }, [game, st.deadline, settings.turnSeconds]);

  const myTurn = !!game && game.phase === 'playing' && game.turn === 0;
  const top = game ? currentTop(game) : null;
  const canPlay = useMemo(() => {
    if (!game || !st.selected.length) return false;
    return validateMove(game, 0, { type: 'play', cards: st.selected }) === null;
  }, [game, st.selected]);
  const noBeat = useMemo(() => (game && top ? legalPlays(game.hands[0], top.combo, null).length === 0 : false), [game, top]);
  const selCombo = parseCombo(st.selected);

  const isPractice = config?.mode === 'practice';
  const shake = st.effect?.kind === 'chop' && !settings.reducedMotion;
  const showWinConfetti = (st.effect?.kind === 'win' || (st.showResult && game?.result?.ranking[0] === 0)) && !settings.reducedMotion;
  useEffect(() => {
    if (st.effect?.kind !== 'chop') return;
    const id = setTimeout(() => useTienLen.setState({ effect: null }), 1900);
    return () => clearTimeout(id);
  }, [st.effect]);
  const warnAlert = useMemo(() => {
    if (!isPractice || !myTurn || !game) return null;
    return getAlerts(toPlayerView(game, 0), names).find((a) => a.severity === 'warn') ?? null;
  }, [isPractice, myTurn, game, names]);

  const handPlan = useMemo(() => {
    if (!isPractice || !game || game.phase !== 'playing' || !game.hands[0].length) return null;
    return analyzeHand(game.hands[0]);
  }, [isPractice, game]);

  if (!config) return null;

  const requestHint = async () => {
    if (!game || game.phase !== 'playing' || game.turn !== 0 || hintLoading) return;
    setHintLoading(true);
    setPanelTab('hint');
    setShowPanel(true);
    const moveCount = game.moveCount;
    try {
      const h = await computeHint(toPlayerView(game, 0), names, { budgetMs: 550 });
      const cur = useTienLen.getState().game;
      if (!cur || cur.moveCount !== moveCount) return;
      setHint(h);
      if (h.move.type === 'play') {
        useTienLen.getState().setSelected(h.move.cards);
        useTienLen.getState().setHinted(h.move.cards);
      } else {
        useTienLen.getState().clearSelection();
        useTienLen.getState().showToast('HLV gợi ý: Bỏ lượt để giữ bài.');
      }
    } finally {
      setHintLoading(false);
    }
  };

  return (
    <div className="frame giu-toi select-none bg-[radial-gradient(ellipse_at_50%_0%,#2d1712_0%,#140d0b_75%)] text-trung">
      <motion.div
        animate={shake ? { x: [0, -7, 7, -5, 5, 0], y: [0, 3, -3, 2, 0] } : { x: 0, y: 0 }}
        transition={{ duration: 0.28 }}
        className="relative h-full w-full"
      >
      {/* Mặt bàn Sơn mài viền vàng */}
      <div className="tray khay-van absolute inset-x-[4.5cqw] bottom-[3cqh] top-[13cqh] rounded-[26cqh] border-2 border-[#e0b257]/35 shadow-[inset_0_0_80px_rgba(0,0,0,0.55),0_20px_50px_rgba(0,0,0,0.65)]" />

      {/* Thanh trên — đồng bộ hệ Sơn mài */}
      <div className="vt-dau-trang absolute inset-x-0 top-0 z-30 flex h-[11.5cqh] min-h-[46px] items-center justify-between border-b border-line/[0.08] bg-[#160f0c]/95 px-[1.2cqw] backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-[0.8cqw]">
          <button type="button" onClick={onLeave} className="btn-ghost h-[8.5cqh] min-h-[38px] shrink-0 rounded-lg px-[1cqw] text-[2.2cqh] font-semibold text-tro hover:text-trung">
            <Icon name="back" size={18} />
            <span className="hidden sm:inline">Rời bàn</span>
          </button>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-display text-[2.7cqh] font-bold text-trung">Tiến Lên Miền Nam</span>
              <span className="hidden rounded-full border border-vang/30 bg-vang/15 px-2 py-0.5 text-[1.6cqh] font-semibold text-vang sm:inline-block">
                {isPractice ? 'Luyện tập HLV' : 'Chơi nhanh'}
              </span>
            </div>
            <div className="truncate text-[1.6cqh] text-tro">Trò chơi giải trí – vàng ảo không có giá trị quy đổi.</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-[0.65cqw] text-[2.1cqh]">
          <span className="hidden rounded-full border border-line/10 bg-then-2 px-[1cqw] py-[0.35cqh] text-tro sm:inline-block">
            Cược <b className="tabular text-trung">{formatGold(config.bet)}</b>
          </span>
          <span className="flex items-center rounded-full border border-vang/25 bg-then-2 px-[0.9cqw] py-[0.3cqh]">
            <Gold value={seats[0]?.gold ?? 0} size="sm" />
          </span>
          <button
            type="button"
            onClick={onAddGold}
            disabled={!!game && game.phase === 'playing'}
            title={game && game.phase === 'playing' ? 'Chỉ thêm vàng được giữa hai ván' : 'Chuyển vàng từ ví vào bàn'}
            className="btn-secondary h-[8.5cqh] min-h-[36px] rounded-lg px-[1cqw] text-[2cqh] font-semibold"
          >
            + Thêm vàng
          </button>
          <button
            type="button"
            onClick={() => settings.set({ sound: !settings.sound })}
            className="btn-ghost grid h-[8.5cqh] min-h-[36px] w-[8.5cqh] min-w-[36px] place-items-center rounded-full text-tro hover:text-trung"
            aria-label={settings.sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
            title="Âm thanh"
          >
            <Icon name={settings.sound ? 'sound' : 'mute'} />
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="btn-ghost grid h-[8.5cqh] min-h-[36px] w-[8.5cqh] min-w-[36px] place-items-center rounded-full text-tro hover:text-trung"
            aria-label="Luật Tiến Lên"
            title="Luật nhanh"
          >
            <Icon name="help" />
          </button>
          <button
            type="button"
            onClick={() => st.setMode(isPractice ? 'quick' : 'practice')}
            className={`btn-secondary h-[8.5cqh] min-h-[36px] rounded-lg px-[1cqw] text-[1.9cqh] font-semibold ${isPractice ? 'border-ngoc/60 text-ngoc-sang' : 'text-tro'}`}
            title="Bật hoặc tắt huấn luyện viên (gợi ý, chấm nước đi, đi lại)"
          >
            {isPractice ? 'HLV: Bật' : 'HLV: Tắt'}
          </button>
          <button
            type="button"
            onClick={() => setShowPanel((v) => !v)}
            className={`btn-secondary h-[8.5cqh] min-h-[36px] rounded-lg px-[1cqw] text-[2cqh] font-semibold ${showPanel ? 'border-vang/60 text-vang' : ''}`}
          >
            {isPractice ? 'HLV' : 'Nhật ký'}
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="btn-ghost grid h-[8.5cqh] min-h-[36px] w-[8.5cqh] min-w-[36px] place-items-center rounded-full text-tro hover:text-trung"
            aria-label="Cài đặt Tiến Lên"
            title="Cài đặt"
          >
            <Icon name="settings" />
          </button>
        </div>
      </div>

      {/* Đang tới lượt ai, còn bao nhiêu giây */}
      {game && game.phase === 'playing' && (
        <>
          <TurnBanner
            name={names[game.turn]}
            isMe={game.turn === 0}
            deadline={st.deadline}
            total={settings.turnSeconds > 0 ? settings.turnSeconds : 20}
            leading={!top}
          />
          <p className="sr-only" aria-live="polite">
            {game.turn === 0 ? 'Tới lượt bạn' : `Tới lượt ${names[game.turn]}`}
          </p>
        </>
      )}

      {/* Ghế */}
      {seats.map((seat, i) => {
        const pos = positions[i];
        if (!game) return null;
        return (
          <div key={seat.id} className="absolute z-20" style={SEAT_STYLE[pos]}>
            <Seat
              seat={seat}
              pos={pos}
              cardCount={game.hands[i].length}
              isTurn={game.phase === 'playing' && game.turn === i}
              deadline={game.turn === i ? st.deadline : null}
              turnSeconds={settings.turnSeconds}
              passed={game.trick.passed[i]}
              thinking={st.thinking === i}
              bubble={st.bubbles[i]}
              place={game.finished.includes(i) ? game.finished.indexOf(i) : null}
              cong={game.cong.includes(i)}
              revealed={game.phase === 'ended' || (isPractice && settings.revealBots) ? game.hands[i] : null}
              fourColor={settings.fourColor}
              onAvatarClick={!seat.isHuman ? () => setEmojiTarget(emojiTarget === seat.id ? null : seat.id) : undefined}
            />
            {/* Ném biểu cảm khi bấm avatar máy */}
            {emojiTarget === seat.id && (
              <div className="panel absolute left-0 top-full z-40 mt-1 flex gap-1 rounded-full px-2 py-1">
                {EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      st.throwEmoji(seat.id, em);
                      setEmojiTarget(null);
                    }}
                    className="grid h-8 w-8 place-items-center rounded-full text-lg transition hover:scale-125 hover:bg-white/15"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Hoạt hình chia bài từ giữa bàn */}
      <AnimatePresence>
        {st.dealing && !settings.reducedMotion && (
          <div className="pointer-events-none absolute inset-0 z-30">
            {positions.flatMap((pos, idx) =>
              [0, 1, 2].map((wave) => (
                <motion.div
                  key={`deal-${idx}-${wave}`}
                  initial={{ left: '50cqw', top: '42cqh', opacity: 1, scale: 0.6 }}
                  animate={{ left: SEAT_CENTER[pos].x, top: SEAT_CENTER[pos].y, opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.34, delay: (idx + wave * positions.length) * 0.03 }}
                  className="absolute h-[8cqh] w-[5.7cqh] -translate-x-1/2 -translate-y-1/2"
                >
                  <CardBack />
                </motion.div>
              )),
            )}
          </div>
        )}
      </AnimatePresence>

      {/* Vàng bay giữa 2 avatar (chặt / trả tiền) */}
      <AnimatePresence>
        {!settings.reducedMotion &&
          st.flights.slice(-4).map((f) => {
            const from = SEAT_CENTER[positions[f.from]];
            const to = SEAT_CENTER[positions[f.to]];
            if (!from || !to) return null;
            return (
              <motion.div
                key={f.id}
                initial={{ left: from.x, top: from.y, opacity: 1, scale: 0.8 }}
                animate={{ left: to.x, top: to.y, opacity: 0, scale: 1.15 }}
                transition={{ duration: 0.75, ease: 'easeInOut' }}
                className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400 px-2 py-0.5 text-[2.2cqh] font-black text-amber-950 shadow-lg"
              >
                +{shortGold(f.amount)}
              </motion.div>
            );
          })}
      </AnimatePresence>

      {/* Biểu cảm bay tới avatar máy */}
      <AnimatePresence>
        {!settings.reducedMotion &&
          st.emojiFlights.map((ef) => {
            const from = SEAT_CENTER[positions[ef.from]];
            const to = SEAT_CENTER[positions[ef.to]];
            if (!from || !to) return null;
            return (
              <motion.div
                key={ef.id}
                initial={{ left: from.x, top: from.y, scale: 0.7, opacity: 1 }}
                animate={{ left: to.x, top: to.y, scale: [1.3, 1.5, 0.9], opacity: [1, 1, 0] }}
                transition={{ duration: 0.55 }}
                className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-1/2 text-[6cqh]"
              >
                {ef.emoji}
              </motion.div>
            );
          })}
      </AnimatePresence>

      {/* Giữa bàn */}
      <div className="absolute left-[22cqw] right-[22cqw] top-[24cqh] z-10 h-[36cqh]">
        {game && <PlayArea trick={game.trick} names={names} positions={positions} fourColor={settings.fourColor} reducedMotion={settings.reducedMotion} />}
      </div>

      {/* Cửa sổ 3 giây chen ngang bằng 4 đôi thông */}
      {st.interrupt && (
        <div className="panel absolute bottom-[38cqh] left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-2xl px-3 py-2 ring-2 ring-amber-400">
          <span className="text-[2.2cqh] font-extrabold text-amber-300">⚡ Chặt chen ngang 4 đôi thông!</span>
          <button type="button" onClick={st.performInterrupt} className="btn-primary min-h-[38px] rounded-xl px-3 text-[2.2cqh] font-extrabold">
            Chặt ngay
          </button>
          <button type="button" onClick={st.dismissInterrupt} className="btn-secondary min-h-[38px] rounded-xl px-2.5 text-[2cqh] font-bold">
            Bỏ qua
          </button>
        </div>
      )}

      {/* Thanh nút (ẩn khi bạn đã về; thay bằng thanh Tua nhanh) */}
      {game && game.phase === 'playing' && !game.out[0] && (
        <div className="absolute bottom-[28cqh] right-[3cqw] z-30">
          <ActionBar
            myTurn={myTurn}
            canPlay={canPlay}
            canPass={!!top}
            noBeat={noBeat}
            hasSelection={st.selected.length > 0}
            sortMode={st.sortMode}
            showHint={isPractice}
            onHint={isPractice ? () => void requestHint() : undefined}
            canUndo={isPractice ? st.undoStack.length > 0 : undefined}
            onUndo={isPractice ? st.undoLastTurn : undefined}
            onPlay={st.playSelected}
            onPass={st.pass}
            onSort={st.cycleSort}
            onClear={st.clearSelection}
          />
        </div>
      )}
      {game && game.phase === 'playing' && game.out[0] && (
        <div className="surface absolute bottom-[8cqh] left-1/2 z-30 flex -translate-x-1/2 flex-wrap items-center justify-center gap-[1.2cqw] rounded-2xl border-vang/45 bg-[#160f0c]/92 px-[2cqw] py-[1.4cqh] shadow-2xl backdrop-blur-md">
          <div className="text-center sm:text-left">
            <div className="font-display text-[2.8cqh] font-bold leading-tight text-vang">
              {game.finished.includes(0)
                ? `Bạn đã về ${['Nhất', 'Nhì', 'Ba', 'Bét'][game.finished.indexOf(0)] ?? 'đích'}!`
                : 'Bạn đã xong ván này'}
            </div>
            <div className="text-[1.9cqh] text-tro">Các máy đang đánh nốt — bạn có thể bỏ qua ngay.</div>
          </div>
          <div className="flex items-center gap-[0.8cqw]">
            <button
              type="button"
              onClick={() => st.skipToResult(false)}
              className="btn-secondary min-h-[44px] h-[8.5cqh] rounded-xl px-[1.5cqw] text-[2.2cqh] font-semibold"
            >
              Xem kết quả ngay
            </button>
            <button
              type="button"
              onClick={() => st.skipToResult(true)}
              className="btn-primary min-h-[44px] h-[8.5cqh] rounded-xl px-[1.8cqw] font-display text-[2.4cqh] font-bold"
            >
              Chơi ván mới ⏭
            </button>
          </div>
        </div>
      )}
      {myTurn && (
        <div className="absolute bottom-[29.5cqh] left-[15cqw] z-30 flex items-center gap-2 text-[2.3cqh] font-semibold text-amber-200 text-shadow">
          <span>
            {st.selected.length ? (selCombo ? `Đang chọn: ${selCombo.cards.length} lá` : 'Bộ chưa hợp lệ') : game?.requiredCard !== null && game?.requiredCard !== undefined ? 'Lượt của bạn — nước đầu phải có 3♠' : 'Lượt của bạn'}
          </span>
          {handPlan && (
            <button
              type="button"
              onClick={() => {
                setPanelTab('analyze');
                setShowPanel(true);
              }}
              className="hidden rounded-full border border-emerald-300/40 bg-emerald-950/80 px-2.5 py-0.5 text-[1.9cqh] font-bold text-emerald-200 hover:bg-emerald-900/90 sm:inline-block"
              title="Mở bảng Phân tích tay bài tối ưu"
            >
              Gợi ý xếp: {handPlan.groups.length} bộ · {handPlan.weak.length} bộ yếu
            </button>
          )}
        </div>
      )}

      {/* Bài trên tay */}
      {game && (
        <div className="absolute bottom-[1.5cqh] left-[13cqw] z-20 flex h-[24cqh] w-[76cqw] items-end justify-center">
          <Hand
            cards={game.hands[0]}
            selected={st.selected}
            hinted={st.hinted}
            sortMode={st.sortMode}
            fourColor={settings.fourColor}
            disabled={game.phase !== 'playing'}
            onToggle={st.toggleCard}
            onSet={st.setSelected}
            onDoubleTap={st.smartSelect}
          />
        </div>
      )}

      {!game && (
        <div className="absolute inset-0 z-30 flex items-center justify-center">
          <button type="button" className="btn-primary min-h-[48px] rounded-2xl px-[4cqw] py-[2cqh] text-[4cqh] font-extrabold" onClick={() => st.startGame()}>
            Bắt đầu ván
          </button>
        </div>
      )}

      {/* Hiệu ứng CHẶT! / TỚI TRẮNG bằng chữ 3D ResultSpotlight */}
      {st.effect?.kind === 'chop' && (
        <ResultSpotlight key={`chop-${st.effect.key}`} title="CHẶT!" detail={st.effect.text} tone="son" net={null} />
      )}
      {st.effect?.kind === 'instant' && (
        <ResultSpotlight key={`inst-${st.effect.key}`} title="TỚI TRẮNG!" detail={st.effect.text} tone="vang" net={null} />
      )}

      {showWinConfetti && <Confetti count={28} />}

      {/* Cảnh báo tình huống & Chấm nước đi (Luyện tập) */}
      {warnAlert && (
        <div className="pointer-events-none absolute left-1/2 top-[13.5cqh] z-30 -translate-x-1/2 rounded-full border border-red-400/70 bg-red-950/90 px-3 py-1 text-[2.1cqh] font-bold text-red-100 shadow-lg">
          ⚠️ {warnAlert.text}
        </div>
      )}
      <AnimatePresence>
        {isPractice && showRatingBanner && st.lastMoveRating && (
          <motion.div
            key={`rate-${st.lastMoveRating.moveIndex}`}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute bottom-[38.5cqh] left-[2cqw] z-30 max-w-[44cqw] rounded-xl border border-white/15 bg-black/80 px-2.5 py-1.5 text-[2cqh] shadow-lg"
          >
            <span className={`mr-1.5 inline-block rounded-full px-2 py-0.5 text-[1.7cqh] font-extrabold ${GRADE_LABELS[st.lastMoveRating.grade].cls}`}>
              {GRADE_LABELS[st.lastMoveRating.grade].label}
            </span>
            <span className="text-slate-100">{st.lastMoveRating.reason}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ngăn kéo Bảng HLV (4 tab) */}
      {showPanel && (
        <div className="absolute bottom-[14cqh] right-[1cqw] top-[13cqh] z-40 w-[36cqw] min-w-[240px] max-w-[96cqw]">
          <CoachPanel
            tab={panelTab}
            onTab={setPanelTab}
            hint={hint}
            hintLoading={hintLoading}
            onRequestHint={() => void requestHint()}
            onApplyHintMove={(cards) => {
              st.setSelected(cards);
              st.setHinted(cards);
            }}
            onClose={() => setShowPanel(false)}
          />
        </div>
      )}

      <AnimatePresence>
        {st.toast && (
          <motion.div
            key={st.toast.key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute left-1/2 top-[12cqh] z-50 -translate-x-1/2 rounded-xl bg-black/80 px-[2cqw] py-[1cqh] text-[2.4cqh] font-semibold"
          >
            {st.toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      {st.showResult && game?.result && (
        <ResultModal
          result={game.result}
          seats={seats}
          bet={config.bet}
          onNext={() => st.startGame()}
          onReplaySame={isPractice ? st.replaySameGame : undefined}
          onReview={st.lastRecordId ? () => go('review', st.lastRecordId) : undefined}
          onLeave={onLeave}
        />
      )}

      {showRules && <TienLenRulesModal bet={config.bet} onClose={() => setShowRules(false)} />}

      {showSettings && (
        <Dialog title="Cài đặt Tiến Lên" onClose={() => setShowSettings(false)}>
          <TienLenSettingsControls compact />
        </Dialog>
      )}
      </motion.div>
    </div>
  );
}
