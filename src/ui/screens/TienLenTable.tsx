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
    if (!game || game.phase !== 'playing' || game.turn !== 0 || !st.deadline || settings.turnSeconds <= 0) {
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

  if (!config) return null;

  const isPractice = config.mode === 'practice';
  const shake = st.effect?.kind === 'chop' && !settings.reducedMotion;
  const showWinConfetti = (st.effect?.kind === 'win' || (st.showResult && game?.result?.ranking[0] === 0)) && !settings.reducedMotion;
  const warnAlert = useMemo(() => {
    if (!isPractice || !myTurn || !game) return null;
    return getAlerts(toPlayerView(game, 0), names).find((a) => a.severity === 'warn') ?? null;
  }, [isPractice, myTurn, game, names]);

  const handPlan = useMemo(() => {
    if (!isPractice || !game || game.phase !== 'playing' || !game.hands[0].length) return null;
    return analyzeHand(game.hands[0]);
  }, [isPractice, game]);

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
    <div className="frame select-none bg-[radial-gradient(ellipse_at_center,#2a1a10_0%,#120a05_100%)]">
      <motion.div
        animate={shake ? { x: [0, -7, 7, -5, 5, 0], y: [0, 3, -3, 2, 0] } : { x: 0, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative h-full w-full"
      >
      {/* Bàn nỉ + viền gỗ */}
      <div className="felt felt-noise wood-rim absolute inset-x-[5cqw] bottom-[3cqh] top-[13cqh] rounded-[28cqh]" />

      {/* Thanh trên */}
      <div className="absolute inset-x-0 top-0 z-30 flex h-[12cqh] items-center justify-between bg-black/30 px-[1.2cqw]">
        <div className="flex min-w-0 items-center gap-[0.8cqw]">
          <button type="button" onClick={onLeave} className="btn-secondary h-[9cqh] min-h-[34px] shrink-0 rounded-lg px-[1.2cqw] text-[2.2cqh] font-bold">
            ← Rời bàn
          </button>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[2.5cqh] font-bold text-amber-200 text-shadow">Tiến Lên Miền Nam</span>
              <span className="hidden rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[1.7cqh] font-bold text-emerald-200 sm:inline-block">
                {isPractice ? 'Luyện tập HLV' : 'Chơi nhanh'}
              </span>
            </div>
            <div className="truncate text-[1.7cqh] text-white/60">Trò chơi giải trí – vàng ảo không có giá trị quy đổi.</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-[0.7cqw] text-[2.1cqh]">
          <span className="hidden rounded-full bg-black/50 px-[1cqw] py-[0.4cqh] sm:inline-block">
            Cược <b className="text-amber-300">{formatGold(config.bet)}</b>
          </span>
          <span className="rounded-full bg-black/50 px-[1cqw] py-[0.4cqh]">
            Vàng <b className="text-amber-300">{formatGold(seats[0]?.gold ?? 0)}</b>
          </span>
          <button
            type="button"
            onClick={onAddGold}
            disabled={!!game && game.phase === 'playing'}
            title={game && game.phase === 'playing' ? 'Chỉ thêm vàng được giữa hai ván' : 'Chuyển vàng từ ví vào bàn'}
            className="btn-secondary h-[9cqh] min-h-[34px] rounded-lg px-[1cqw] text-[2.1cqh] font-bold"
          >
            + Thêm vàng
          </button>
          <button
            type="button"
            onClick={() => settings.set({ music: !settings.music })}
            className={`btn-secondary grid h-[9cqh] min-h-[34px] w-[9cqh] min-w-[34px] place-items-center rounded-lg text-[2.4cqh] ${settings.music ? 'ring-1 ring-amber-300' : 'opacity-65'}`}
            aria-label={settings.music ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
            title="Nhạc nền"
          >
            🎵
          </button>
          <button
            type="button"
            onClick={() => settings.set({ sound: !settings.sound })}
            className="btn-secondary grid h-[9cqh] min-h-[34px] w-[9cqh] min-w-[34px] place-items-center rounded-lg text-[2.4cqh]"
            aria-label={settings.sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
            title="Âm thanh"
          >
            {settings.sound ? '🔊' : '🔇'}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="btn-secondary grid h-[9cqh] min-h-[34px] w-[9cqh] min-w-[34px] place-items-center rounded-lg text-[2.4cqh] font-extrabold"
            aria-label="Luật Tiến Lên"
            title="Luật nhanh"
          >
            ?
          </button>
          <button
            type="button"
            onClick={() => st.setMode(isPractice ? 'quick' : 'practice')}
            className={`btn-secondary h-[9cqh] min-h-[34px] rounded-lg px-[1cqw] text-[2cqh] font-bold ${isPractice ? 'ring-2 ring-emerald-300 text-emerald-200' : 'opacity-85'}`}
            title="Bật hoặc tắt Chế độ Học (HLV gợi ý, chấm nước đi, đi lại)"
          >
            {isPractice ? 'Học: Bật' : 'Học: Tắt'}
          </button>
          <button
            type="button"
            onClick={() => setShowPanel((v) => !v)}
            className={`btn-secondary h-[9cqh] min-h-[34px] rounded-lg px-[1cqw] text-[2.1cqh] font-bold ${showPanel ? 'ring-2 ring-amber-300' : ''}`}
          >
            {isPractice ? 'HLV' : 'Nhật ký'}
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="btn-secondary grid h-[9cqh] min-h-[34px] w-[9cqh] min-w-[34px] place-items-center rounded-lg text-[2.4cqh]"
            aria-label="Cài đặt Tiến Lên"
            title="Cài đặt"
          >
            ⚙
          </button>
        </div>
      </div>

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

      {/* Thanh nút */}
      {game && game.phase === 'playing' && (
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

      {/* Hiệu ứng CHẶT! / TỚI TRẮNG */}
      <AnimatePresence>
        {st.effect?.kind === 'chop' && (
          <motion.div
            key={st.effect.key}
            initial={{ scale: 0.3, opacity: 0, rotate: -12 }}
            animate={{ scale: 1, opacity: 1, rotate: -6 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 14 }}
            onAnimationComplete={() => setTimeout(() => useTienLen.setState({ effect: null }), 700)}
            className="pointer-events-none absolute left-1/2 top-[30cqh] z-40 -translate-x-1/2 text-[12cqh] font-black text-red-500 [text-shadow:0_0_2cqh_#fde047,0_4px_0_#7f1d1d]"
          >
            CHẶT!
          </motion.div>
        )}
        {st.effect?.kind === 'instant' && (
          <motion.div
            key={st.effect.key}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute left-1/2 top-[28cqh] z-40 -translate-x-1/2 rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-amber-500 to-red-700 px-[4cqw] py-[1.8cqh] text-center shadow-2xl"
          >
            <div className="text-[7cqh] font-black text-white text-shadow">TỚI TRẮNG!</div>
            <div className="text-[3cqh] font-bold text-amber-100">{st.effect.text}</div>
          </motion.div>
        )}
      </AnimatePresence>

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
