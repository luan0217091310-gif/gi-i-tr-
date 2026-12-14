import { useEffect, useState } from 'react';
import type { RoomSummary } from '../../../server/tienLenRooms';
import { apiCreateRoom, apiJoinRoom, apiListRooms } from '../../api/client';
import { useAuth } from '../../auth/authStore';
import type { PlayerCount } from '../../engine';
import { TienLenSetup } from '../../lobby/TienLenSetup';
import { useApp } from '../../store/appStore';
import { enterTienLen } from '../../wallet/sessionController';
import { DISCLAIMER, Dialog, Segmented } from '../components/Dialog';
import { formatGold } from '../format';

const ROOM_BETS = [1_000, 5_000, 20_000, 50_000, 100_000] as const;

export function TienLenRoomsScreen() {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [joinCode, setJoinCode] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [roomTitle, setRoomTitle] = useState('');
  const [roomBet, setRoomBet] = useState<number>(5_000);
  const [maxPlayers, setMaxPlayers] = useState<PlayerCount>(4);
  const [isPublic, setIsPublic] = useState(true);
  const [soloSetup, setSoloSetup] = useState<null | 'quick' | 'practice'>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const playerId = auth.user?.id ?? auth.guestId;
  const playerName = auth.user?.displayName ?? 'Khách';

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const r = await apiListRooms();
      if (alive && r.ok && r.data) setRooms(r.data);
    };
    void load();
    const id = setInterval(() => void load(), 2500);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const handleJoin = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) {
      setErr('Nhập mã phòng 6 ký tự hợp lệ.');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const r = await apiJoinRoom({ code: clean, playerId, playerName, avatarVariant: auth.user?.avatarVariant ?? 0 });
      if (!r.ok || !r.data) {
        setErr(r.error ?? 'Không vào được phòng.');
        return;
      }
      go('tienlen-online', r.data.code);
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await apiCreateRoom({
        playerId,
        playerName,
        avatarVariant: auth.user?.avatarVariant ?? 0,
        title: roomTitle.trim() || undefined,
        bet: roomBet,
        maxPlayers,
        isPublic,
      });
      if (!r.ok || !r.data) {
        setErr(r.error ?? 'Không tạo được phòng.');
        return;
      }
      setShowCreate(false);
      go('tienlen-online', r.data.code);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#124530_0%,#06140e_78%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-amber-300/20 bg-black/45 px-4 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go('lobby')} className="btn-secondary min-h-[40px] rounded-full px-4 text-sm font-bold">
            ← Sảnh
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-amber-300">Tiến Lên Miền Nam — Chơi với máy &amp; Chơi Online</h1>
            <p className="text-xs text-slate-300">Nhiều bàn theo mức cược · Tạo phòng mã 6 ký tự rủ bạn bè cùng đánh</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 space-y-5">
        {err && <div className="rounded-xl border border-red-400/50 bg-red-950/60 p-3 text-sm text-red-200">{err}</div>}

        {/* Khu 1: Chơi với máy & Học chơi */}
        <section className="rounded-3xl border border-emerald-400/35 bg-emerald-950/35 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-emerald-200">Chơi với Máy AI &amp; Huấn luyện viên</h2>
              <p className="text-xs text-slate-300">4 cấp bot (Tập sự → Cao thủ Monte Carlo), hỗ trợ Undo, gợi ý Top 3, 10 bài học &amp; 16 thế bài.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setSoloSetup('quick')} className="btn-primary min-h-[42px] rounded-xl px-4 text-sm font-extrabold">
                Chơi nhanh với Máy
              </button>
              <button type="button" onClick={() => setSoloSetup('practice')} className="btn-secondary min-h-[42px] rounded-xl px-4 text-sm font-bold">
                Luyện tập cùng HLV
              </button>
              <button type="button" onClick={() => go('lessons')} className="btn-secondary min-h-[42px] rounded-xl px-3 text-xs font-bold">
                10 Bài học
              </button>
              <button type="button" onClick={() => go('puzzles')} className="btn-secondary min-h-[42px] rounded-xl px-3 text-xs font-bold">
                16 Thế bài
              </button>
            </div>
          </div>
        </section>

        {/* Khu 2: Chơi Online với bạn bè */}
        <section className="space-y-4 rounded-3xl border border-amber-300/30 bg-black/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-amber-300">Chơi Online cùng bạn bè (Phòng đồng bộ Server)</h2>
              <p className="text-xs text-slate-300">Tạo phòng riêng lấy mã 6 ký tự gửi bạn bè, hoặc vào ngay các bàn nhiều mức cược đang mở bên dưới.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Nhập mã phòng (6 ký tự)"
                  maxLength={6}
                  aria-label="Mã phòng 6 ký tự"
                  className="min-h-[42px] w-44 rounded-xl border border-white/20 bg-black/50 px-3 text-sm font-bold uppercase tracking-widest text-amber-200 outline-none focus:border-amber-300"
                />
                <button
                  type="button"
                  disabled={busy || joinCode.trim().length < 4}
                  onClick={() => void handleJoin(joinCode)}
                  className="btn-secondary min-h-[42px] rounded-xl px-4 text-xs font-extrabold"
                >
                  Vào mã
                </button>
              </div>
              <button type="button" onClick={() => setShowCreate(true)} className="btn-primary min-h-[42px] rounded-xl px-4 text-sm font-extrabold">
                + Tạo phòng mới
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {rooms.map((r) => (
              <div key={r.code} className="flex flex-col rounded-2xl border border-white/15 bg-white/5 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-amber-400/20 px-2 py-0.5 font-mono text-xs font-extrabold text-amber-300">{r.code}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.status === 'playing' ? 'bg-rose-500/25 text-rose-200' : 'bg-emerald-500/25 text-emerald-200'}`}>
                    {r.status === 'playing' ? 'Đang chơi' : 'Đang mở'}
                  </span>
                </div>
                <div className="mt-2 text-sm font-extrabold text-white">{r.title}</div>
                <div className="mt-1 text-xs text-slate-300">
                  Cược: <b className="text-amber-200">{formatGold(r.bet)}</b> · Ghế: <b>{r.seatsCount}/{r.maxPlayers}</b>
                </div>
                <button
                  type="button"
                  disabled={busy || r.status === 'playing'}
                  onClick={() => void handleJoin(r.code)}
                  className="btn-primary mt-3 min-h-[38px] w-full rounded-xl text-xs font-extrabold disabled:opacity-50"
                >
                  {r.status === 'playing' ? 'Đang đánh…' : 'Vào bàn này'}
                </button>
              </div>
            ))}
          </div>
        </section>

        <footer className="pb-4 text-center text-xs text-white/55">{DISCLAIMER}</footer>
      </main>

      {showCreate && (
        <Dialog title="Tạo phòng Tiến Lên Online" onClose={() => setShowCreate(false)}>
          <div className="space-y-3">
            <div>
              <label htmlFor="room-title" className="mb-1 block text-xs font-bold text-amber-200">
                Tên phòng (tuỳ chọn)
              </label>
              <input
                id="room-title"
                type="text"
                value={roomTitle}
                onChange={(e) => setRoomTitle(e.target.value)}
                placeholder={`Phòng của ${playerName}`}
                className="min-h-[42px] w-full rounded-xl border border-white/20 bg-black/45 px-3 text-sm text-white outline-none focus:border-amber-300"
              />
            </div>

            <div>
              <div className="mb-1 text-xs font-bold text-amber-200">Mức cược mỗi ván (vàng ảo)</div>
              <div className="grid grid-cols-5 gap-1.5">
                {ROOM_BETS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setRoomBet(b)}
                    className={`min-h-[38px] rounded-lg text-xs font-bold ${roomBet === b ? 'btn-primary' : 'btn-secondary'}`}
                  >
                    {b >= 1000 ? `${b / 1000}K` : b}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 text-xs font-bold text-amber-200">Số người tối đa</div>
              <Segmented
                value={maxPlayers}
                onChange={setMaxPlayers}
                options={[
                  { value: 2 as PlayerCount, label: '2 người' },
                  { value: 3 as PlayerCount, label: '3 người' },
                  { value: 4 as PlayerCount, label: '4 người' },
                ]}
              />
            </div>

            <div>
              <div className="mb-1 text-xs font-bold text-amber-200">Hiển thị phòng</div>
              <Segmented
                value={isPublic ? 'pub' : 'priv'}
                onChange={(v) => setIsPublic(v === 'pub')}
                options={[
                  { value: 'pub', label: 'Công khai trên sảnh' },
                  { value: 'priv', label: 'Riêng tư (chỉ vào bằng mã 6 ký tự)' },
                ]}
              />
            </div>

            <button type="button" disabled={busy} onClick={() => void handleCreate()} className="btn-primary min-h-[46px] w-full rounded-xl text-sm font-extrabold">
              {busy ? 'Đang tạo phòng…' : 'Tạo phòng & Lấy mã mời'}
            </button>
          </div>
        </Dialog>
      )}

      {soloSetup && (
        <TienLenSetup
          initialMode={soloSetup}
          onCancel={() => setSoloSetup(null)}
          onEnter={(cfg, amount) => {
            try {
              enterTienLen(cfg, amount);
              setSoloSetup(null);
            } catch (e) {
              setErr(e instanceof Error ? e.message : 'Không vào bàn được.');
              setSoloSetup(null);
            }
          }}
        />
      )}
    </div>
  );
}
