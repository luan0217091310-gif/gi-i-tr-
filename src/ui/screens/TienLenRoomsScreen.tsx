import { useEffect, useState } from 'react';
import type { RoomSummary } from '../../../server/tienLenRooms';
import { apiCreateRoom, apiJoinRoom, apiListRooms } from '../../api/client';
import { useAuth } from '../../auth/authStore';
import type { PlayerCount } from '../../engine';
import { TienLenSetup } from '../../lobby/TienLenSetup';
import { useApp } from '../../store/appStore';
import { enterTienLen } from '../../wallet/sessionController';
import { Dialog, Segmented } from '../components/Dialog';
import { shortGold } from '../format';
import { AppShell, Gold, PageTitle } from '../kit/AppShell';
import { TextField } from '../kit/Field';
import { Icon } from '../kit/Icon';

const ROOM_BETS = [1_000, 5_000, 20_000, 50_000, 100_000] as const;

function Seats({ used, max }: { used: number; max: number }) {
  return (
    <span className="flex items-center gap-1" aria-label={`${used} trên ${max} ghế đã có người`}>
      {Array.from({ length: max }).map((_, i) => (
        <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < used ? 'bg-vang' : 'border border-line/25'}`} />
      ))}
    </span>
  );
}

export function TienLenRoomsScreen() {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [roomTitle, setRoomTitle] = useState('');
  const [roomBet, setRoomBet] = useState<number>(5_000);
  const [maxPlayers, setMaxPlayers] = useState<PlayerCount>(4);
  const [isPublic, setIsPublic] = useState(true);
  const [soloSetup, setSoloSetup] = useState<null | 'quick' | 'practice'>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [joinErr, setJoinErr] = useState<string | null>(null);

  const playerId = auth.user?.id ?? auth.guestId;
  const playerName = auth.user?.displayName ?? 'Khách';

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const r = await apiListRooms();
      if (!alive) return;
      if (r.ok && r.data) setRooms(r.data);
      else setRooms((prev) => prev ?? []);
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
      setJoinErr('Mã phòng có 6 ký tự, ví dụ AB3K9Q.');
      return;
    }
    setBusy(true);
    setJoinErr(null);
    try {
      const r = await apiJoinRoom({ code: clean, playerId, playerName, avatarVariant: auth.user?.avatarVariant ?? 0 });
      if (!r.ok || !r.data) {
        setJoinErr(r.error ?? 'Không vào được phòng. Kiểm tra lại mã.');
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
    <AppShell active="play">
      <button type="button" onClick={() => go('lobby')} className="btn-ghost -ml-3 mb-2 min-h-[44px] rounded-lg px-3 text-[15px] font-semibold text-tro">
        <Icon name="back" size={18} />
        Sảnh
      </button>
      <PageTitle title="Tiến Lên Miền Nam" lead="Đánh với máy để luyện tay, hoặc mở phòng và gửi mã cho bạn bè cùng vào." />
      {err && (
        <p role="alert" className="mb-6 rounded-xl border border-son-sang/50 bg-son/15 px-4 py-3 text-[15px]">
          {err}
        </p>
      )}

      <section className="mb-10 grid gap-4 sm:grid-cols-2" aria-label="Chơi với máy">
        <button type="button" onClick={() => setSoloSetup('quick')} className="tray khay-van flex min-h-[132px] flex-col justify-between p-6 text-left">
          <span className="font-display text-[28px] font-bold leading-none text-trung">Chơi với máy</span>
          <span className="text-[15px] text-trung/80">Chọn số người, cấp máy và mức cược rồi vào bàn ngay.</span>
        </button>
        <button type="button" onClick={() => setSoloSetup('practice')} className="surface flex min-h-[132px] flex-col justify-between p-6 text-left transition hover:border-line/20">
          <span className="flex items-center gap-2 font-display text-[28px] font-bold leading-none text-trung">
            <Icon name="lightbulb" size={24} className="text-vang" />
            Luyện cùng huấn luyện viên
          </span>
          <span className="text-[15px] text-tro">Gợi ý nước đi, chấm điểm từng nước, cho đi lại khi lỡ tay.</span>
        </button>
      </section>

      <section aria-labelledby="online-h">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 id="online-h" className="font-display text-[30px] font-bold leading-none text-trung">
            Phòng với bạn bè
          </h2>
          <button type="button" onClick={() => setShowCreate(true)} className="btn-primary min-h-[48px] rounded-xl px-5 font-bold">
            <Icon name="plus" size={18} />
            Tạo phòng
          </button>
        </div>

        <form
          className="surface mb-5 flex flex-wrap items-end gap-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void handleJoin(joinCode);
          }}
        >
          <TextField
            className="min-w-[200px] flex-1"
            label="Có mã phòng?"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="AB3K9Q"
            error={joinErr}
            style={{ letterSpacing: '0.2em', fontWeight: 700 }}
          />
          <button type="submit" disabled={busy || joinCode.trim().length < 4} className="btn-secondary min-h-[48px] rounded-xl px-6 font-semibold">
            Vào phòng
          </button>
        </form>

        {rooms === null ? (
          <p className="py-8 text-center text-tro">Đang tải danh sách phòng…</p>
        ) : rooms.length === 0 ? (
          <div className="surface px-6 py-10 text-center">
            <p className="text-[16px] text-trung">Chưa có phòng nào đang mở.</p>
            <p className="mt-1 text-tro">Tạo phòng rồi gửi mã cho bạn bè; ghế trống có thể lấp bằng máy.</p>
          </div>
        ) : (
          <ul className="surface divide-y divide-line/[0.07] overflow-hidden">
            {rooms.map((r) => (
              <li key={r.code} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3.5 sm:px-5">
                <span className="w-[86px] font-display text-lg font-bold tracking-[0.08em] text-trung">{r.code}</span>
                <span className="min-w-[10rem] flex-1">
                  <span className="block font-semibold text-trung">{r.title}</span>
                  <span className="mt-0.5 flex items-center gap-3 text-sm text-tro">
                    <span className="flex items-center gap-1.5">
                      Cược <Gold value={r.bet} size="sm" />
                    </span>
                    <Seats used={r.seatsCount} max={r.maxPlayers} />
                  </span>
                </span>
                {r.status === 'playing' ? (
                  <span className="min-w-[112px] text-center text-sm text-tro">Đang đánh</span>
                ) : (
                  <button type="button" disabled={busy} onClick={() => void handleJoin(r.code)} className="btn-secondary min-h-[44px] min-w-[112px] rounded-xl px-4 font-semibold">
                    Vào bàn
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {showCreate && (
        <Dialog title="Tạo phòng" onClose={() => setShowCreate(false)}>
          <div className="space-y-5">
            <TextField label="Tên phòng" hint="Có thể để trống." value={roomTitle} onChange={(e) => setRoomTitle(e.target.value)} placeholder={`Phòng của ${playerName}`} />
            <div>
              <div className="mb-2 text-sm font-semibold text-trung">Mức cược mỗi ván</div>
              <Segmented label="Mức cược" value={roomBet} onChange={setRoomBet} options={ROOM_BETS.map((b) => ({ value: b, label: shortGold(b) }))} />
            </div>
            <div>
              <div className="mb-2 text-sm font-semibold text-trung">Số người</div>
              <Segmented
                label="Số người"
                value={maxPlayers}
                onChange={setMaxPlayers}
                options={[
                  { value: 2 as PlayerCount, label: '2' },
                  { value: 3 as PlayerCount, label: '3' },
                  { value: 4 as PlayerCount, label: '4' },
                ]}
              />
            </div>
            <div>
              <div className="mb-2 text-sm font-semibold text-trung">Ai thấy phòng?</div>
              <Segmented
                label="Hiển thị phòng"
                value={isPublic ? 'pub' : 'priv'}
                onChange={(v) => setIsPublic(v === 'pub')}
                options={[
                  { value: 'pub', label: 'Mọi người' },
                  { value: 'priv', label: 'Chỉ ai có mã' },
                ]}
              />
            </div>
            <button type="button" disabled={busy} onClick={() => void handleCreate()} className="btn-primary min-h-[52px] w-full rounded-xl text-[17px] font-bold">
              {busy ? 'Đang tạo…' : 'Tạo phòng và lấy mã'}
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
    </AppShell>
  );
}
