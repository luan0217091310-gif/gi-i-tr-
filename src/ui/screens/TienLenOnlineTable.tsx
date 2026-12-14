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
    <div className="flex h-full flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,#124530_0%,#06140e_80%)] text-white">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-300/20 bg-black/45 px-3 py-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void handleLeave()} className="btn-secondary min-h-[38px] rounded-lg px-3 text-xs font-bold">
            ← Rời phòng
          </button>
          <div className="leading-tight">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold text-amber-300">{room?.title ?? `Phòng ${code}`}</span>
              <button
                type="button"
                onClick={copyCode}
                className="rounded-md border border-amber-300/50 bg-amber-400/20 px-2 py-0.5 font-mono text-xs font-black text-amber-200 hover:bg-amber-400/35"
                title="Bấm để sao chép mã phòng mời bạn bè"
              >
                Mã: {code} 📋
              </button>
              {room && <span className="text-xs text-emerald-200">Cược: <b>{formatGold(room.bet)}</b></span>}
            </div>
            <div className="text-[10px] text-white/60">Chế độ Online đồng bộ Server · Mỗi người chỉ thấy bài của chính mình</div>
          </div>
        </div>
        {turnRemSec !== null && room?.status === 'playing' && (
          <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${turnRemSec <= 6 ? 'bg-red-600 text-white' : 'bg-black/55 text-amber-200'}`}>
            Thời gian lượt: {turnRemSec}s
          </span>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 scroll-thin">
        {!room ? (
          <div className="py-12 text-center text-sm text-slate-300">Đang kết nối phòng {code}…</div>
        ) : (
          <div className="mx-auto grid max-w-6xl gap-3 lg:grid-cols-[1fr_270px]">
            <div className="space-y-3">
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
                      className={`rounded-2xl border p-2.5 transition ${
                        isTurn ? 'border-amber-300 bg-amber-400/15 ring-2 ring-amber-300/60' : 'border-white/15 bg-black/35'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2 ring-amber-300/50">
                          {s.avatarImage ? <img src={s.avatarImage} alt="" className="h-full w-full object-cover" /> : <Avatar variant={s.avatarVariant} human={!s.isBot} />}
                        </div>
                        <div className="min-w-0 leading-tight">
                          <div className="truncate text-xs font-extrabold text-white">
                            {s.name} {s.playerId === room.hostId ? '👑' : ''}
                          </div>
                          <div className="text-[10px] text-amber-200">
                            {s.isBot ? 'Máy AI' : `VIP ${s.vipLevel}`} {s.disconnected ? '· Mất mạng' : ''}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        {room.status === 'waiting' ? (
                          <span className={s.ready ? 'font-bold text-emerald-300' : 'text-slate-400'}>{s.ready ? '✓ Sẵn sàng' : 'Chưa sẵn sàng'}</span>
                        ) : (
                          <>
                            <span className="font-bold text-white">
                              {placeIdx >= 0 ? `Về ${['Nhất', 'Nhì', 'Ba', 'Bét'][placeIdx]}` : `${count} lá`}
                            </span>
                            {passed && !isTurn && <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">đã bỏ</span>}
                            {count === 1 && placeIdx < 0 && <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-extrabold">BÁO!</span>}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mặt bàn trung tâm */}
              <div className="felt wood-rim flex min-h-[200px] flex-col items-center justify-center rounded-3xl p-4">
                {room.status === 'waiting' ? (
                  <div className="space-y-3 text-center">
                    <div className="text-lg font-extrabold text-amber-300">Phòng chờ ({room.seats.length}/{room.maxPlayers} người)</div>
                    <p className="text-xs text-emerald-100/85">
                      Gửi mã <b className="rounded bg-black/40 px-2 py-0.5 font-mono text-amber-200">{room.code}</b> cho bạn bè vào cùng bàn, hoặc bấm Thêm máy để chơi ngay!
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {meSeatObj && !isHost && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiRoomReady(room.code, !meSeatObj.ready, playerId);
                            if (r.ok && r.data) setRoom(r.data);
                          }}
                          className="btn-secondary min-h-[42px] rounded-xl px-4 text-sm font-bold"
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
                          className="btn-secondary min-h-[42px] rounded-xl px-4 text-sm font-bold"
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
                          className="btn-primary min-h-[42px] rounded-xl px-6 text-sm font-extrabold"
                        >
                          Bắt đầu ván đấu
                        </button>
                      )}
                    </div>
                  </div>
                ) : room.status === 'ended' && room.result ? (
                  <div className="w-full max-w-md space-y-3 rounded-2xl bg-black/55 p-4 text-center">
                    <div className="text-xl font-extrabold text-amber-300">Kết thúc ván #{room.roundNumber}</div>
                    <div className="space-y-1.5 text-sm">
                      {room.result.ranking.map((seatIdx, place) => {
                        const s = room.seats[seatIdx];
                        return (
                          <div key={seatIdx} className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-1.5">
                            <span className="font-bold text-amber-200">{['Nhất', 'Nhì', 'Ba', 'Bét'][place] ?? `Hạng ${place + 1}`}</span>
                            <span className="font-semibold text-white">{s?.name ?? `Ghế ${seatIdx + 1}`}</span>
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
                        className="btn-primary min-h-[42px] w-full rounded-xl text-sm font-extrabold"
                      >
                        Chơi ván tiếp theo
                      </button>
                    )}
                  </div>
                ) : topPlay ? (
                  <div className="space-y-2 text-center">
                    <div className="flex justify-center">
                      {topPlay.combo.cards.map((c, idx) => (
                        <div key={c} className="h-24 w-[68px] sm:h-28 sm:w-20" style={{ marginLeft: idx ? -22 : 0 }}>
                          <CardFace card={c} fourColor={fourColor} />
                        </div>
                      ))}
                    </div>
                    <div className="inline-block rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-amber-200">
                      {room.seats[topPlay.player]?.name} · {comboName(topPlay.combo)}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-full bg-black/45 px-4 py-1.5 text-sm font-bold text-amber-200">
                    {view ? `${room.seats[view.turn]?.name ?? 'Người chơi'} dẫn vòng mới` : 'Đang chia bài…'}
                  </div>
                )}
              </div>

              {/* Bài trên tay của chính người chơi */}
              {view && room.status === 'playing' && (
                <div className="rounded-2xl border border-amber-300/25 bg-black/40 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-amber-200">
                      {myTurn
                        ? view.requiredCard !== null
                          ? 'Lượt của bạn — ván đầu cần đánh có 3♠'
                          : 'Lượt của bạn!'
                        : `Đang đợi ${room.seats[view.turn]?.name ?? 'đối thủ'}…`}
                      {selected.length > 0 && ` · Đang chọn ${parseCombo(selected) ? comboName(parseCombo(selected)!) : `${selected.length} lá`}`}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setSelected([])} disabled={selected.length === 0} className="btn-secondary min-h-[38px] rounded-xl px-3 text-xs font-bold">
                        Chọn lại
                      </button>
                      <button
                        type="button"
                        disabled={!myTurn || !topPlay || busy}
                        onClick={() => void sendMove({ type: 'pass' })}
                        className="btn-danger min-h-[38px] rounded-xl px-4 text-xs font-extrabold disabled:opacity-40"
                      >
                        Bỏ lượt
                      </button>
                      <button
                        type="button"
                        disabled={!myTurn || selected.length === 0 || busy}
                        onClick={() => void sendMove({ type: 'play', cards: sortCards(selected) })}
                        className="btn-primary min-h-[38px] rounded-xl px-5 text-xs font-extrabold disabled:opacity-40"
                      >
                        Đánh
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-center gap-1 pt-2">
                    {view.hand.map((c) => {
                      const isSel = selected.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => toggleCard(c)}
                          className={`h-24 w-[66px] rounded-lg transition sm:h-28 sm:w-[76px] ${isSel ? '-translate-y-3 ring-2 ring-amber-300 shadow-xl' : 'hover:-translate-y-1'}`}
                        >
                          <CardFace card={c} fourColor={fourColor} highlight={isSel} />
                        </button>
                      );
                    })}
                    {view.hand.length === 0 && (
                      <div className="flex items-center gap-2 py-4 text-sm font-bold text-emerald-300">
                        <div className="h-12 w-9"><CardBack /></div>
                        Bạn đã hết bài — chờ kết thúc ván!
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Chat phòng */}
            <aside className="flex h-[420px] flex-col rounded-2xl border border-white/15 bg-black/45 p-3 lg:h-auto">
              <div className="mb-2 border-b border-white/10 pb-1.5 text-xs font-extrabold text-amber-300">Trò chuyện trong phòng</div>
              <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs scroll-thin">
                {room.chat.map((m) => (
                  <div key={m.id} className="rounded-lg bg-white/5 px-2.5 py-1.5">
                    <span className="font-bold text-amber-200">{m.sender}: </span>
                    <span className="text-slate-100">{m.text}</span>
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
                  className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-white/15 bg-black/50 px-2.5 text-xs text-white outline-none focus:border-amber-300"
                />
                <button type="submit" className="btn-primary min-h-[38px] rounded-xl px-3 text-xs font-extrabold">
                  Gửi
                </button>
              </form>
            </aside>
          </div>
        )}
      </div>

      <footer className="shrink-0 py-1 text-center text-[10px] text-white/50">{DISCLAIMER}</footer>

      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full border border-amber-300/50 bg-slate-950/95 px-4 py-1.5 text-xs font-bold text-amber-200 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
