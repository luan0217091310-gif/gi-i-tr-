import { useEffect, useMemo, useState } from 'react';
import type { RoomClientView } from '../../../server/tienLenRooms';
import {
  apiJoinRoom,
  apiRoomChat,
  apiRoomFillBots,
  apiRoomLeave,
  apiRoomMove,
  apiRoomReady,
  apiRoomStart,
  apiRoomState,
} from '../../api/client';
import { playSfx } from '../../audio/sound';
import { useAuth } from '../../auth/authStore';
import { type Card, sortCards } from '../../engine/cards';
import { comboName, parseCombo } from '../../engine/combos';
import { useApp } from '../../store/appStore';
import { useSettings } from '../../store/settingsStore';
import { Avatar } from '../components/Avatar';
import { CardBack, CardFace } from '../components/Card';
import { DISCLAIMER } from '../components/Dialog';
import { formatGold } from '../format';
import { Icon } from '../kit/Icon';

const ROOM_STORAGE_KEY = 'huuluan:lastOnlineRoom';

/** Bàn Tiến Lên Miền Nam Online đồng bộ real-time qua server (không bao giờ lộ bài đối thủ). */
export function TienLenOnlineTable({ code }: { code: string }) {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const fourColor = useSettings((s) => s.fourColor);
  const playerId = auth.user?.id ?? auth.guestId;
  const playerName = auth.user?.displayName ?? 'Khách';

  const [room, setRoom] = useState<RoomClientView | null>(null);
  const [selected, setSelected] = useState<Card[]>([]);
  const [chatText, setChatText] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    try {
      localStorage.setItem(ROOM_STORAGE_KEY, code);
    } catch {
      /* ignore */
    }
  }, [code]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  // Đồng bộ đồng hồ đếm ngược lượt mỗi 500ms
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  // Poll trạng thái phòng từ server mỗi 1.1 giây (tự động khôi phục ghế nếu tải lại trang)
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      let r = await apiRoomState(code, playerId);
      if (alive && r.ok && r.data && r.data.mySeatIndex === -1 && r.data.status === 'waiting') {
        r = await apiJoinRoom({ code, playerId, playerName, avatarVariant: auth.user?.avatarVariant ?? 0 });
      }
      if (!alive) return;
      if (r.ok && r.data) {
        setRoom(r.data);
      }
    };
    void poll();
    const id = setInterval(() => void poll(), 1100);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [code, playerId, playerName]);

  const view = room?.view ?? null;
  const mySeat = room?.mySeatIndex ?? -1;
  const myTurn = !!view && view.phase === 'playing' && view.turn === mySeat;
  const isHost = room?.hostId === playerId;
  const meSeatObj = room?.seats.find((s) => s.playerId === playerId) ?? null;

  const topPlay = useMemo(() => {
    if (!view || !view.trick.plays.length) return null;
    return view.trick.plays[view.trick.plays.length - 1];
  }, [view]);

  // Dọn các lá đã chọn nếu không còn trên tay
  useEffect(() => {
    if (!view) {
      setSelected([]);
      return;
    }
    setSelected((prev) => prev.filter((c) => view.hand.includes(c)));
  }, [view?.hand.join(',')]);

  const toggleCard = (c: Card) => {
    playSfx('select');
    setSelected((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const sendMove = async (move: { type: 'play'; cards: Card[] } | { type: 'pass' }) => {
    if (!room || busy) return;
    setBusy(true);
    try {
      const r = await apiRoomMove(room.code, move, room.version, playerId);
      if (!r.ok || !r.data) {
        setToast(r.error ?? 'Nước đi chưa hợp lệ.');
        return;
      }
      playSfx(move.type === 'pass' ? 'pass' : 'play');
      setSelected([]);
      setRoom(r.data);
      if (r.data.status === 'ended') void auth.hydrateFromServer();
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    await apiRoomLeave(code, playerId);
    try {
      localStorage.removeItem(ROOM_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    go('tienlen-rooms');
  };

  const copyCode = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code);
      setToast(`Đã sao chép mã phòng ${code} — gửi cho bạn bè ngay!`);
    }
  };

  const sendChatMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || !room) return;
    const txt = chatText.trim();
    setChatText('');
    const r = await apiRoomChat(room.code, txt, playerId, playerName);
    if (r.ok && r.data) setRoom(r.data);
  };

  const turnRemSec = room?.turnDeadline ? Math.max(0, Math.ceil((room.turnDeadline - nowMs) / 1000)) : null;

  return (
    <div className="giu-toi flex h-full flex-col overflow-hidden bg-[radial-gradient(ellipse_at_50%_0%,#2d1712_0%,#140d0b_70%)] text-trung">
      <header className="vt-dau-trang flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line/[0.08] bg-[#160f0c]/95 px-3 py-2 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={() => void handleLeave()} className="btn-ghost min-h-[42px] shrink-0 rounded-lg px-2.5 text-[14px] font-semibold text-tro hover:text-trung">
            <Icon name="back" size={18} />
            <span className="hidden sm:inline">Rời phòng</span>
          </button>
          <div className="min-w-0 leading-tight">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-display text-[18px] font-bold text-trung sm:text-[20px]">{room?.title ?? `Phòng ${code}`}</span>
              <button
                type="button"
                onClick={copyCode}
                className="rounded-md border border-vang/45 bg-vang/15 px-2 py-0.5 font-mono text-[12px] font-bold text-vang hover:bg-vang/25"
                title="Bấm để sao chép mã phòng mời bạn bè"
              >
                Mã: {code}
              </button>
              {room && <span className="text-[13px] text-tro">Cược: <b className="tabular text-vang">{formatGold(room.bet)}</b></span>}
            </div>
            <div className="truncate text-[12px] text-tro">Chế độ Online đồng bộ Server · Mỗi người chỉ thấy bài của chính mình</div>
          </div>
        </div>
        {turnRemSec !== null && room?.status === 'playing' && view && (
          <span
            role="timer"
            className={`flex items-center gap-2 rounded-full border px-3.5 py-1 text-[13px] font-semibold ${turnRemSec <= 5 ? 'dong-ho-gap border-son-sang/60 bg-son text-white' : 'border-line/12 bg-then-2 text-trung'}`}
          >
            Lượt của {view.turn === mySeat ? 'bạn' : (room.seats.find((x) => x.seatIndex === view.turn)?.name ?? 'người chơi')}
            <b className="font-display text-[19px] tabular">{turnRemSec}</b> giây
          </span>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 scroll-thin">
        {!room ? (
          <div className="py-12 text-center text-sm text-tro">Đang kết nối phòng {code}…</div>
        ) : (
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="min-w-0 space-y-3">
              {/* Danh sách ghế / Đối thủ */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {room.seats.map((s) => {
                  const isTurn = view?.phase === 'playing' && view.turn === s.seatIndex;
                  const count = view ? view.handCounts[s.seatIndex] : 0;
                  const passed = view ? view.trick.passed[s.seatIndex] : false;
                  const placeIdx = view ? view.finished.indexOf(s.seatIndex) : -1;
                  return (
                    <div
                      key={s.seatIndex}
                      className={`surface rounded-2xl p-2.5 transition ${
                        isTurn ? 'luot-sang border-vang/70 bg-vang/10' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2 ring-vang/50">
                          {s.avatarImage ? <img src={s.avatarImage} alt="" className="h-full w-full object-cover" /> : <Avatar variant={s.avatarVariant} human={!s.isBot} />}
                        </div>
                        <div className="min-w-0 leading-tight">
                          <div className="truncate text-[13px] font-bold text-trung">
                            {s.name} {s.playerId === room.hostId ? '· Chủ' : ''}
                          </div>
                          <div className="text-[11px] text-tro">
                            {s.isBot ? 'Máy AI' : `VIP ${s.vipLevel}`} {s.disconnected ? '· Mất mạng' : ''}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[12px]">
                        {room.status === 'waiting' ? (
                          <span className={s.ready ? 'font-semibold text-ngoc-sang' : 'text-tro'}>{s.ready ? '✓ Sẵn sàng' : 'Chưa sẵn sàng'}</span>
                        ) : (
                          <>
                            <span className="font-semibold text-trung">
                              {placeIdx >= 0 ? `Về ${['Nhất', 'Nhì', 'Ba', 'Bét'][placeIdx]}` : `${count} lá`}
                            </span>
                            {passed && !isTurn && <span className="rounded bg-then px-1.5 py-0.5 text-[11px] text-tro">đã bỏ</span>}
                            {isTurn && turnRemSec !== null && (
                              <span className={`font-display text-[18px] font-bold tabular ${turnRemSec <= 5 ? 'text-son-sang' : 'text-vang'}`}>{turnRemSec}s</span>
                            )}
                            {count === 1 && placeIdx < 0 && <span className="rounded bg-son px-1.5 py-0.5 text-[11px] font-bold text-white">BÁO!</span>}
                          </>
                        )}
                      </div>
                      {isTurn && turnRemSec !== null && (
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/40" aria-hidden="true">
                          <div
                            className={`h-full rounded-full ${turnRemSec <= 5 ? 'bg-son-sang' : 'bg-vang'}`}
                            style={{ width: `${Math.min(100, (turnRemSec / 25) * 100)}%`, transition: 'width 1s linear' }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Mặt bàn Sơn mài trung tâm */}
              <div className="tray khay-van flex min-h-[210px] flex-col items-center justify-center rounded-3xl p-4 sm:p-6">
                {room.status === 'waiting' ? (
                  <div className="space-y-3 text-center">
                    <div className="font-display text-[22px] font-bold text-trung">Phòng chờ ({room.seats.length}/{room.maxPlayers} người)</div>
                    <p className="text-[14px] text-tro">
                      Gửi mã <b className="rounded bg-black/45 px-2 py-0.5 font-mono text-vang">{room.code}</b> cho bạn bè vào cùng bàn, hoặc thêm máy để chơi ngay.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {meSeatObj && !isHost && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiRoomReady(room.code, !meSeatObj.ready, playerId);
                            if (r.ok && r.data) setRoom(r.data);
                          }}
                          className="btn-secondary min-h-[44px] rounded-xl px-4 text-[14px] font-semibold"
                        >
                          {meSeatObj.ready ? 'Huỷ sẵn sàng' : 'Bấm Sẵn sàng'}
                        </button>
                      )}
                      {room.seats.length < room.maxPlayers && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiRoomFillBots(room.code, playerId);
                            if (r.ok && r.data) setRoom(r.data);
                          }}
                          className="btn-secondary min-h-[44px] rounded-xl px-4 text-[14px] font-semibold"
                        >
                          + Thêm máy lấp ghế trống
                        </button>
                      )}
                      {(isHost || room.hostId === 'system') && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiRoomStart(room.code, playerId);
                            if (r.ok && r.data) setRoom(r.data);
                            else setToast(r.error ?? 'Chưa bắt đầu được.');
                          }}
                          className="btn-primary min-h-[44px] rounded-xl px-6 text-[15px] font-bold"
                        >
                          Bắt đầu ván đấu
                        </button>
                      )}
                    </div>
                  </div>
                ) : room.status === 'ended' && room.result ? (
                  <div className="w-full max-w-md space-y-3 rounded-2xl border border-line/12 bg-black/45 p-4 text-center">
                    <div className="font-display text-[22px] font-bold text-vang">Kết thúc ván #{room.roundNumber}</div>
                    <div className="space-y-1.5 text-[14px]">
                      {room.result.ranking.map((seatIdx, place) => {
                        const s = room.seats[seatIdx];
                        return (
                          <div key={seatIdx} className="flex items-center justify-between rounded-xl bg-then-2 px-3 py-2">
                            <span className="font-bold text-vang">{['Nhất', 'Nhì', 'Ba', 'Bét'][place] ?? `Hạng ${place + 1}`}</span>
                            <span className="font-semibold text-trung">{s?.name ?? `Ghế ${seatIdx + 1}`}</span>
                          </div>
                        );
                      })}
                    </div>
                    {(isHost || room.hostId === 'system') && (
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await apiRoomStart(room.code, playerId);
                          if (r.ok && r.data) setRoom(r.data);
                        }}
                        className="btn-primary min-h-[46px] w-full rounded-xl text-[15px] font-bold"
                      >
                        Chơi ván tiếp theo
                      </button>
                    )}
                  </div>
                ) : topPlay ? (
                  <div className="space-y-2.5 text-center">
                    <div className="flex justify-center">
                      {topPlay.combo.cards.map((c, idx) => {
                        const n = topPlay.combo.cards.length;
                        const tilt = n > 1 ? ((idx - (n - 1) / 2) / Math.max(1, n - 1)) * 4 : -1.5;
                        return (
                          <div
                            key={c}
                            className="h-24 w-[68px] drop-shadow-[0_8px_14px_rgba(0,0,0,0.5)] sm:h-28 sm:w-20"
                            style={{ marginLeft: idx ? -22 : 0, transform: `rotate(${tilt}deg)` }}
                          >
                            <CardFace card={c} fourColor={fourColor} />
                          </div>
                        );
                      })}
                    </div>
                    <div className="inline-block rounded-full border border-vang/25 bg-[#160f0c]/85 px-3.5 py-1 text-[13px] font-semibold text-trung">
                      {room.seats[topPlay.player]?.name} · {comboName(topPlay.combo)}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-full border border-line/12 bg-[#160f0c]/70 px-4 py-1.5 text-[14px] font-semibold text-trung">
                    {view ? `${room.seats[view.turn]?.name ?? 'Người chơi'} dẫn vòng mới` : 'Đang chia bài…'}
                  </div>
                )}
              </div>

              {/* Bài trên tay của chính người chơi */}
              {view && room.status === 'playing' && (
                <div className="surface space-y-3 rounded-2xl p-3 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[13px] font-semibold text-vang">
                      {myTurn
                        ? view.requiredCard !== null
                          ? 'Lượt của bạn — ván đầu cần đánh có 3♠'
                          : 'Lượt của bạn!'
                        : `Đang đợi ${room.seats[view.turn]?.name ?? 'đối thủ'}…`}
                      {selected.length > 0 && ` · Đang chọn ${parseCombo(selected) ? comboName(parseCombo(selected)!) : `${selected.length} lá`}`}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setSelected([])} disabled={selected.length === 0} className="btn-secondary min-h-[42px] rounded-xl px-3 text-[13px] font-semibold">
                        Chọn lại
                      </button>
                      <button
                        type="button"
                        disabled={!myTurn || !topPlay || busy}
                        onClick={() => void sendMove({ type: 'pass' })}
                        className="btn-danger min-h-[42px] rounded-xl px-4 text-[13px] font-bold disabled:opacity-40"
                      >
                        Bỏ lượt
                      </button>
                      <button
                        type="button"
                        disabled={!myTurn || selected.length === 0 || busy}
                        onClick={() => void sendMove({ type: 'play', cards: sortCards(selected) })}
                        className="btn-primary min-h-[42px] rounded-xl px-5 font-display text-[15px] font-bold disabled:opacity-40"
                      >
                        Đánh
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-center gap-1 pt-2">
                    {view.hand.map((c, idx) => {
                      const isSel = selected.includes(c);
                      const n = view.hand.length;
                      const deg = n > 1 ? ((idx - (n - 1) / 2) / Math.max(1, (n - 1) / 2)) * Math.min(7, n * 0.65) : 0;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => toggleCard(c)}
                          style={{ transform: `rotate(${isSel ? deg * 0.25 : deg}deg)` }}
                          className={`h-24 w-[66px] rounded-lg transition-transform duration-150 sm:h-28 sm:w-[76px] ${
                            isSel ? '-translate-y-3 ring-2 ring-vang shadow-xl' : 'hover:-translate-y-1.5'
                          }`}
                        >
                          <CardFace card={c} fourColor={fourColor} highlight={isSel} />
                        </button>
                      );
                    })}
                    {view.hand.length === 0 && (
                      <div className="flex items-center gap-2 py-4 text-[14px] font-semibold text-ngoc-sang">
                        <div className="h-12 w-9"><CardBack /></div>
                        Bạn đã hết bài — chờ kết thúc ván!
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Chat phòng */}
            <aside className="surface flex h-[380px] min-w-0 flex-col rounded-2xl p-3 lg:h-auto">
              <div className="mb-2 border-b border-line/10 pb-2 font-display text-[15px] font-bold text-trung">Trò chuyện trong phòng</div>
              <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1 text-[13px] scroll-thin">
                {room.chat.map((m) => (
                  <div key={m.id} className="rounded-lg bg-then px-2.5 py-1.5">
                    <span className="font-semibold text-vang">{m.sender}: </span>
                    <span className="text-trung">{m.text}</span>
                  </div>
                ))}
              </div>
              <form onSubmit={sendChatMsg} className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Nhắn với bạn bè…"
                  maxLength={120}
                  className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-line/12 bg-then px-3 text-[13px] text-trung outline-none focus:border-vang"
                />
                <button type="submit" className="btn-primary min-h-[42px] rounded-xl px-3.5 text-[13px] font-bold">
                  Gửi
                </button>
              </form>
            </aside>
          </div>
        )}
      </div>

      <footer className="shrink-0 py-1.5 text-center text-[11px] text-tro">{DISCLAIMER}</footer>

      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full border border-vang/45 bg-[#160f0c]/95 px-4 py-1.5 text-[13px] font-semibold text-trung shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
