import { useEffect, useState } from 'react';
import type { LeaderboardEntry } from '../../../server/auth';
import { apiGetLeaderboard } from '../../api/client';
import { useAuth } from '../../auth/authStore';
import { MIN_GAMES_FOR_SKILL_RANK, VIP_FORMULA_TEXT } from '../../shared/vip';
import { useApp } from '../../store/appStore';
import { Avatar } from '../components/Avatar';
import { DISCLAIMER } from '../components/Dialog';
import { formatGold, signedGold } from '../format';

export function LeaderboardScreen() {
  const go = useApp((s) => s.go);
  const auth = useAuth();
  const [mode, setMode] = useState<'vip' | 'skill'>('vip');
  const [list, setList] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void apiGetLeaderboard(mode).then((r) => {
      if (!alive) return;
      if (r.ok && r.data) setList(r.data);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [mode]);

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#154032_0%,#071510_75%)] scroll-thin">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-amber-300/20 bg-black/45 px-4 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go('lobby')} className="btn-secondary min-h-[40px] rounded-full px-4 text-sm font-bold">
            ← Sảnh
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-amber-300">Bảng Xếp Hạng Cao Thủ &amp; Cấp VIP</h1>
            <p className="text-xs text-slate-300">Tách bạch rõ xếp hạng kỹ năng Tiến Lên và điểm VIP tổng hợp</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 px-4 py-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-black/35 p-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setMode('vip')}
              className={`min-h-[38px] rounded-xl px-4 text-xs font-extrabold ${mode === 'vip' ? 'bg-amber-400 text-amber-950' : 'text-slate-200 hover:bg-white/10'}`}
            >
              Xếp hạng VIP &amp; Học tập
            </button>
            <button
              type="button"
              onClick={() => setMode('skill')}
              className={`min-h-[38px] rounded-xl px-4 text-xs font-extrabold ${mode === 'skill' ? 'bg-amber-400 text-amber-950' : 'text-slate-200 hover:bg-white/10'}`}
            >
              Kỹ năng Tiến Lên (Tỉ lệ thắng)
            </button>
          </div>
          <span className="px-2 text-[11px] text-slate-300">
            {mode === 'skill' ? `Yêu cầu tối thiểu ${MIN_GAMES_FOR_SKILL_RANK} ván Tiến Lên` : 'Tính từ thành tích do Server xác thực'}
          </span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-slate-300">{VIP_FORMULA_TEXT}</div>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-300">Đang tải bảng xếp hạng…</div>
        ) : (
          <div className="space-y-2">
            {list.map((row) => {
              const isMe = auth.user?.id === row.id;
              const medal = row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : `#${row.rank}`;
              return (
                <div
                  key={row.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                    isMe ? 'border-amber-300 bg-amber-400/15 ring-1 ring-amber-300' : 'border-white/10 bg-black/35'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-8 text-center text-base font-black text-amber-300">{medal}</span>
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2" style={{ ['--tw-ring-color' as string]: row.vipRing }}>
                      {row.avatarImage ? <img src={row.avatarImage} alt="" className="h-full w-full object-cover" /> : <Avatar variant={row.avatarVariant} human={!row.isBot} />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-white">{row.displayName}</span>
                        {isMe && <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">Bạn</span>}
                        <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                          VIP {row.vipLevel} · {row.vipShort}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        Tiến Lên: {row.wins}/{row.games} thắng ({row.winRate}%) · Bài học {row.lessonsDone}/10 · Thế bài {row.puzzlesSolved}/16
                      </div>
                    </div>
                  </div>

                  <div className="text-right text-xs">
                    <div className="text-sm font-black text-amber-300">
                      {mode === 'skill' ? `${row.winRate}% thắng` : `${formatGold(row.vipPoints)} điểm VIP`}
                    </div>
                    <div className={row.netProfit >= 0 ? 'text-emerald-300' : 'text-red-300'}>
                      Lãi Tiến Lên: {signedGold(row.netProfit)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <footer className="pb-4 text-center text-xs text-white/55">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}
