import { useEffect, useState } from 'react';
import type { LeaderboardEntry } from '../../../server/auth';
import { apiGetLeaderboard } from '../../api/client';
import { useAuth } from '../../auth/authStore';
import { MIN_GAMES_FOR_SKILL_RANK, VIP_FORMULA_TEXT } from '../../shared/vip';
import { Avatar } from '../components/Avatar';
import { formatGold } from '../format';
import { AppShell, Gold, PageTitle, SubTabs } from '../kit/AppShell';
import { Icon } from '../kit/Icon';

/** Ba hạng đầu: vàng, bạc, đồng (viền + chữ), còn lại số thứ hạng trầm. */
const PODIUM = ['border-vang text-vang', 'border-[#c9c2b8] text-[#e4ddd2]', 'border-[#c0773f] text-[#e9a06a]'];

function RankBadge({ rank }: { rank: number }) {
  const tone = PODIUM[rank - 1] ?? 'border-line/15 text-tro';
  return (
    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 font-display text-[18px] font-bold tabular ${tone}`} aria-label={`Hạng ${rank}`}>
      {rank}
    </span>
  );
}

/** Minh hoạ bảng trống: ba bậc bục, chưa ai đứng. */
function EmptyPodium() {
  return (
    <svg viewBox="0 0 220 120" className="mx-auto h-28 w-auto" aria-hidden="true">
      <rect x="20" y="62" width="56" height="48" rx="6" className="fill-then-3" />
      <rect x="82" y="38" width="56" height="72" rx="6" className="fill-then-4" />
      <rect x="144" y="74" width="56" height="36" rx="6" className="fill-then-3" />
      <text x="110" y="82" textAnchor="middle" className="fill-vang font-display" fontSize="26" fontWeight="700">
        1
      </text>
      <text x="48" y="94" textAnchor="middle" className="fill-tro font-display" fontSize="20" fontWeight="700">
        2
      </text>
      <text x="172" y="98" textAnchor="middle" className="fill-tro font-display" fontSize="18" fontWeight="700">
        3
      </text>
      <path d="M110 10 l5 10 11 1.6 -8 7.8 1.9 11 -9.9-5.2 -9.9 5.2 1.9-11 -8-7.8 11-1.6z" className="fill-vang/70" />
    </svg>
  );
}

export function LeaderboardScreen() {
  const auth = useAuth();
  const [mode, setMode] = useState<'vip' | 'skill'>('vip');
  const [list, setList] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void apiGetLeaderboard(mode).then((r) => {
      if (!alive) return;
      setList(r.ok && r.data ? r.data : []);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [mode]);

  return (
    <AppShell active="rank">
      <PageTitle title="Xếp hạng" lead="Hai bảng tách riêng: điểm VIP cộng dồn từ việc chơi và học, và kỹ năng Tiến Lên tính theo tỉ lệ thắng." />

      <SubTabs
        value={mode}
        onChange={setMode}
        items={[
          { value: 'vip', label: 'Điểm VIP' },
          { value: 'skill', label: 'Kỹ năng Tiến Lên' },
        ]}
      />

      <p className="mb-5 max-w-3xl text-[14px] leading-relaxed text-tro">
        {mode === 'skill' ? `Chỉ xếp người đã chơi ít nhất ${MIN_GAMES_FOR_SKILL_RANK} ván Tiến Lên, để tỉ lệ thắng có ý nghĩa.` : VIP_FORMULA_TEXT}
      </p>

      {loading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Đang tải bảng xếp hạng">
          {[0, 1, 2].map((i) => (
            <div key={i} className="surface h-[76px] animate-pulse opacity-60" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <section className="surface flex flex-col items-center px-6 py-10 text-center">
          <EmptyPodium />
          <h2 className="mt-4 font-display text-[24px] font-bold text-trung">Bục còn trống</h2>
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-tro">
            {mode === 'skill'
              ? `Chưa ai đủ ${MIN_GAMES_FOR_SKILL_RANK} ván Tiến Lên. Chơi đủ số ván là tên bạn sẽ hiện ở đây.`
              : 'Chưa có tài khoản nào được xếp. Tạo tài khoản rồi rủ bạn bè cùng chơi để bảng có tên.'}
          </p>
          {!auth.user && (
            <button type="button" onClick={() => auth.openAuth('register')} className="btn-primary mt-5 min-h-[48px] rounded-xl px-6 font-bold">
              Tạo tài khoản
            </button>
          )}
        </section>
      ) : (
        <ol className="space-y-2">
          {list.map((row) => {
            const isMe = auth.user?.id === row.id;
            return (
              <li
                key={row.id}
                className={`surface flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 ${isMe ? 'shadow-[inset_0_0_0_1.5px_rgba(216,166,72,0.65)]' : ''}`}
              >
                <RankBadge rank={row.rank} />
                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full ring-2" style={{ ['--tw-ring-color' as string]: row.vipRing }}>
                  {row.avatarImage ? <img src={row.avatarImage} alt="" className="h-full w-full object-cover" /> : <Avatar variant={row.avatarVariant} human={!row.isBot} />}
                </div>
                <div className="min-w-0 flex-1 basis-[180px]">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-semibold text-trung">{row.displayName}</span>
                    {isMe && <span className="rounded-full bg-vang/20 px-2 py-0.5 text-[12px] font-semibold text-vang">Bạn</span>}
                    <span className="rounded-full border border-vang/35 px-2 py-0.5 text-[12px] font-semibold text-trung/85">
                      VIP {row.vipLevel}, {row.vipShort}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[13px] text-tro">
                    Tiến Lên thắng {row.wins}/{row.games} ván ({row.winRate}%), bài học {row.lessonsDone}/10, thế bài {row.puzzlesSolved}/16
                  </p>
                </div>
                <div className="ml-auto text-right">
                  <p className="font-display text-[20px] font-bold tabular text-trung">
                    {mode === 'skill' ? `${row.winRate}% thắng` : `${formatGold(row.vipPoints)} điểm`}
                  </p>
                  <p className="flex items-center justify-end gap-1.5 text-[13px] text-tro">
                    Lãi Tiến Lên <Gold value={row.netProfit} size="sm" signed />
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {auth.user && (
        <p className="mt-6 flex items-center gap-2 text-[14px] text-tro">
          <Icon name="chart" size={16} />
          Bảng cập nhật sau mỗi ván bạn chơi xong.
        </p>
      )}
    </AppShell>
  );
}
