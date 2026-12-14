import { useEffect, useMemo, useRef, useState } from 'react';
import type { LiveTaiXiuHistoryItem } from '../../../server/liveTables';
import { SubTabs } from '../../ui/kit/AppShell';
import { HonestTips } from '../../ui/kit/TableChrome';
import { TAIXIU_LABELS, type TaiXiuBetType } from '../engine/taixiu.config';
import { betRatioForRoll, evaluateDice } from '../engine/taixiu';

type Outcome = LiveTaiXiuHistoryItem['outcome'];

/** Màu chấm biểu đồ — đã kiểm bằng trình kiểm bảng màu (mù màu, tương phản trên nền tối). */
const MARK: Record<Outcome, string> = { tai: '#e2553a', xiu: '#6d8fd8', triple: '#4fae8a' };
/** Màu nền ô có chữ trắng (đủ tương phản 4,5:1 cho chữ 12px). */
const FILL: Record<Outcome, string> = { tai: '#b23a22', xiu: '#3d63b8', triple: '#2e7d63' };
const NAME: Record<Outcome, string> = { tai: 'Tài', xiu: 'Xỉu', triple: 'Bão' };
const SURFACE = '#2a1d18';

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-tro">
      {(['tai', 'xiu', 'triple'] as const).map((o) => (
        <span key={o} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: MARK[o] }} />
          {NAME[o]}
        </span>
      ))}
    </div>
  );
}

/** Cầu hạt: 6 hàng, đi theo cột; mỗi hạt ghi tổng điểm. Tự cuộn tới phiên mới nhất. */
function BeadRoad({ history }: { history: LiveTaiXiuHistoryItem[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ left: ref.current.scrollWidth });
  }, [history.length]);
  const cols = Math.max(8, Math.ceil(history.length / 6));
  return (
    <div ref={ref} className="overflow-x-auto rounded-xl bg-then p-2 scroll-thin" role="img" aria-label={`Cầu hạt ${history.length} phiên`}>
      <div className="grid w-max grid-flow-col grid-rows-6 gap-1" style={{ gridTemplateColumns: `repeat(${cols}, 28px)` }}>
        {Array.from({ length: cols * 6 }).map((_, i) => {
          const h = history[i];
          return h ? (
            <span
              key={i}
              title={`Phiên ${h.roundInShoe}: ${h.dice.join(' + ')} = ${h.total}, ${NAME[h.outcome]}`}
              className="grid h-7 w-7 place-items-center rounded-full text-[12px] font-bold tabular text-white"
              style={{ background: FILL[h.outcome] }}
            >
              {h.total}
            </span>
          ) : (
            <span key={i} className="h-7 w-7 rounded-full border border-line/[0.07]" />
          );
        })}
      </div>
    </div>
  );
}

/** Đại lộ Tài/Xỉu: mỗi cột là một chuỗi cùng bên; Bão đánh dấu bằng vạch ngọc trên ô cuối, không cắt chuỗi. */
function BigRoad({ history }: { history: LiveTaiXiuHistoryItem[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const cells = useMemo(() => {
    const out: { col: number; row: number; o: 'tai' | 'xiu'; bao: number; total: number }[] = [];
    let col = -1;
    let row = 0;
    let last: 'tai' | 'xiu' | null = null;
    for (const h of history) {
      if (h.outcome === 'triple') {
        if (out.length) out[out.length - 1].bao++;
        continue;
      }
      if (h.outcome === last && row < 5) row++;
      else if (h.outcome === last) col++; // chuỗi dài quá 6 thì kéo đuôi sang phải
      else {
        col = out.length ? Math.max(...out.filter((c) => c.row === 0).map((c) => c.col)) + 1 : 0;
        row = 0;
      }
      last = h.outcome;
      out.push({ col, row, o: h.outcome, bao: 0, total: h.total });
    }
    return out;
  }, [history]);
  const cols = Math.max(12, (cells.length ? Math.max(...cells.map((c) => c.col)) : 0) + 2);
  useEffect(() => {
    ref.current?.scrollTo({ left: ref.current.scrollWidth });
  }, [cells.length]);
  return (
    <div ref={ref} className="overflow-x-auto rounded-xl bg-then p-2 scroll-thin" role="img" aria-label="Đại lộ Tài Xỉu">
      <svg width={cols * 22} height={6 * 22} className="block">
        {Array.from({ length: cols + 1 }).map((_, i) => (
          <line key={`v${i}`} x1={i * 22} y1={0} x2={i * 22} y2={132} stroke="#f2e9da" strokeOpacity="0.06" />
        ))}
        {Array.from({ length: 7 }).map((_, i) => (
          <line key={`h${i}`} x1={0} y1={i * 22} x2={cols * 22} y2={i * 22} stroke="#f2e9da" strokeOpacity="0.06" />
        ))}
        {cells.map((c, i) => (
          <g key={i}>
            <title>{`${NAME[c.o]} ${c.total}${c.bao ? `, sau đó ${c.bao} lần Bão` : ''}`}</title>
            <circle cx={c.col * 22 + 11} cy={c.row * 22 + 11} r={7.5} fill="none" stroke={MARK[c.o]} strokeWidth="2.5" />
            {c.bao > 0 && <line x1={c.col * 22 + 4} y1={c.row * 22 + 18} x2={c.col * 22 + 18} y2={c.row * 22 + 4} stroke={MARK.triple} strokeWidth="2.5" />}
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Biểu đồ đường: tổng 3 viên theo phiên, ranh Tài/Xỉu ở 10,5. Rê chuột/chạm để xem phiên. */
function TotalChart({ history, hover, setHover }: { history: LiveTaiXiuHistoryItem[]; hover: number | null; setHover: (i: number | null) => void }) {
  const W = 320;
  const H = 168;
  const pad = { l: 26, r: 10, t: 10, b: 22 };
  const n = history.length;
  const x = (i: number) => pad.l + (n <= 1 ? 0 : (i / (n - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + ((18 - v) / 15) * (H - pad.t - pad.b);
  const path = history.map((h, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(h.total).toFixed(1)}`).join('');
  const hv = hover !== null ? history[hover] : null;
  return (
    <figure className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Biểu đồ tổng điểm ${n} phiên gần nhất`} onPointerLeave={() => setHover(null)}>
        {[3, 10.5, 18].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#f2e9da" strokeOpacity={v === 10.5 ? 0.35 : 0.08} strokeDasharray={v === 10.5 ? '4 4' : undefined} />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#a8978a">
              {v === 10.5 ? '' : v}
            </text>
          </g>
        ))}
        <text x={W - pad.r} y={y(10.5) - 5} textAnchor="end" fontSize="11" fill="#a8978a">
          Tài ↑ ↓ Xỉu
        </text>
        <path d={path} fill="none" stroke="#a8978a" strokeWidth="2" strokeLinejoin="round" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="#f2e9da" strokeOpacity="0.35" />}
        {history.map((h, i) => (
          <circle key={i} cx={x(i)} cy={y(h.total)} r={hover === i ? 5.5 : 4} fill={MARK[h.outcome]} stroke={SURFACE} strokeWidth="2" />
        ))}
        {/* vùng bắt rê chuột rộng hơn chấm */}
        {history.map((_, i) => (
          <rect
            key={`hit${i}`}
            x={x(i) - (W - pad.l - pad.r) / Math.max(1, n - 1) / 2}
            y={0}
            width={Math.max(8, (W - pad.l - pad.r) / Math.max(1, n - 1))}
            height={H}
            fill="transparent"
            onPointerEnter={() => setHover(i)}
            onPointerDown={() => setHover(i)}
          />
        ))}
        <text x={pad.l} y={H - 5} fontSize="11" fill="#a8978a">
          Phiên {history[0]?.roundInShoe ?? ''}
        </text>
        <text x={W - pad.r} y={H - 5} textAnchor="end" fontSize="11" fill="#a8978a">
          Phiên {history[n - 1]?.roundInShoe ?? ''}
        </text>
      </svg>
      {hv && (
        <figcaption className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-lg border border-line/15 bg-then-3 px-3 py-1.5 text-[13px] text-trung shadow-lg">
          Phiên {hv.roundInShoe}: {hv.dice.join(' + ')} = <b className="tabular">{hv.total}</b>, {NAME[hv.outcome]}
        </figcaption>
      )}
    </figure>
  );
}

/** Ba biểu đồ nhỏ, mỗi viên một biểu đồ (thang 1–6), dùng chung vị trí rê chuột với biểu đồ tổng. */
function DieChart({ idx, history, hover, setHover }: { idx: 0 | 1 | 2; history: LiveTaiXiuHistoryItem[]; hover: number | null; setHover: (i: number | null) => void }) {
  const W = 320;
  const H = 58;
  const pad = { l: 26, r: 26, t: 6, b: 6 };
  const n = history.length;
  const x = (i: number) => pad.l + (n <= 1 ? 0 : (i / (n - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + ((6 - v) / 5) * (H - pad.t - pad.b);
  const path = history.map((h, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(h.dice[idx]).toFixed(1)}`).join('');
  const last = history[n - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Biểu đồ viên ${idx + 1}`} onPointerLeave={() => setHover(null)}>
      <text x={0} y={H / 2 + 4} fontSize="11" fill="#a8978a">
        V{idx + 1}
      </text>
      {[1, 6].map((v) => (
        <line key={v} x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#f2e9da" strokeOpacity="0.07" />
      ))}
      <path d={path} fill="none" stroke="#f2e9da" strokeOpacity="0.75" strokeWidth="1.75" strokeLinejoin="round" />
      {hover !== null && history[hover] && (
        <>
          <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} stroke="#f2e9da" strokeOpacity="0.3" />
          <circle cx={x(hover)} cy={y(history[hover].dice[idx])} r={4.5} fill="#f2e9da" stroke={SURFACE} strokeWidth="2" />
        </>
      )}
      {last && (
        <text x={W - pad.r + 6} y={y(last.dice[idx]) + 4} fontSize="12" fontWeight="700" fill="#f2e9da">
          {last.dice[idx]}
        </text>
      )}
      {history.map((_, i) => (
        <rect
          key={i}
          x={x(i) - (W - pad.l - pad.r) / Math.max(1, n - 1) / 2}
          y={0}
          width={Math.max(8, (W - pad.l - pad.r) / Math.max(1, n - 1))}
          height={H}
          fill="transparent"
          onPointerEnter={() => setHover(i)}
          onPointerDown={() => setHover(i)}
        />
      ))}
    </svg>
  );
}

/** Tần suất từng mặt (cả 3 viên), vạch đứt là mức kỳ vọng nếu xúc xắc đều. */
function FaceBars({ history }: { history: LiveTaiXiuHistoryItem[] }) {
  const counts = [1, 2, 3, 4, 5, 6].map((f) => history.reduce((s, h) => s + h.dice.filter((d) => d === f).length, 0));
  const expected = (history.length * 3) / 6;
  const max = Math.max(1, expected * 1.6, ...counts);
  return (
    <div className="space-y-1.5" role="img" aria-label={`Số lần ra từng mặt: ${counts.map((c, i) => `mặt ${i + 1}: ${c}`).join(', ')}`}>
      {counts.map((c, i) => (
        <div key={i} className="grid grid-cols-[48px_1fr_28px] items-center gap-2 text-[13px]">
          <span className="text-tro">Mặt {i + 1}</span>
          <span className="relative h-3 rounded-full bg-then">
            <span className="absolute inset-y-0 left-0 rounded-full bg-[#d8a648]" style={{ width: `${(c / max) * 100}%` }} />
            <span className="absolute inset-y-[-3px] w-px bg-trung/50" style={{ left: `${(expected / max) * 100}%` }} />
          </span>
          <span className="text-right tabular text-trung">{c}</span>
        </div>
      ))}
      <p className="pt-1 text-[12px] text-tro">Vạch dọc: số lần trung bình nếu mọi mặt ra đều ({expected.toFixed(1).replace('.', ',')}).</p>
    </div>
  );
}

/** Lợi thế nhà cái của từng cửa, tính trực tiếp từ luật trả thưởng trên 216 khả năng. */
function houseEdge(bet: TaiXiuBetType): number {
  let ev = 0;
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++)
      for (let c = 1; c <= 6; c++) {
        const r = betRatioForRoll(bet, evaluateDice([a, b, c]));
        ev += r > 0 ? r : -1;
      }
  return -ev / 216;
}

export function TaiXiuInsights({ history }: { history: LiveTaiXiuHistoryItem[] }) {
  const [tab, setTab] = useState<'road' | 'chart' | 'tips'>('road');
  const [hover, setHover] = useState<number | null>(null);
  const recent = history.slice(-30);
  const counts = { tai: 0, xiu: 0, triple: 0 } as Record<Outcome, number>;
  for (const h of history) counts[h.outcome]++;
  const streak = (() => {
    const nt = history.filter((h) => h.outcome !== 'triple');
    const last = nt[nt.length - 1];
    if (!last) return null;
    let k = 0;
    for (let i = nt.length - 1; i >= 0 && nt[i].outcome === last.outcome; i--) k++;
    return k >= 2 ? `${NAME[last.outcome]} đang ra ${k} phiên liền.` : null;
  })();
  const edges = useMemo(
    () =>
      (['tai', 'even', 'single1', 'total9', 'anyTriple', 'total4'] as TaiXiuBetType[]).map((b) => ({
        label: b === 'tai' ? 'Tài hoặc Xỉu' : b === 'even' ? 'Chẵn hoặc Lẻ' : b === 'single1' ? 'Đoán mặt' : b === 'total9' ? 'Tổng 9–12' : b === 'total4' ? 'Tổng 4 hoặc 17' : TAIXIU_LABELS[b],
        edge: houseEdge(b),
      })),
    [],
  );
  const minEdge = Math.min(...edges.map((e) => e.edge));

  return (
    <div>
      <SubTabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'road', label: 'Bảng cầu' },
          { value: 'chart', label: 'Biểu đồ' },
          { value: 'tips', label: 'Gợi ý' },
        ]}
      />
      {history.length === 0 && tab !== 'tips' ? (
        <p className="py-6 text-center text-tro">Cầu mới, chưa có phiên nào.</p>
      ) : tab === 'road' ? (
        <div className="space-y-4">
          <dl className="grid grid-cols-3 gap-2">
            {(['tai', 'xiu', 'triple'] as const).map((o) => (
              <div key={o} className="rounded-xl bg-then px-3 py-2">
                <dt className="flex items-center gap-1.5 text-[13px] text-tro">
                  <span className="h-2 w-2 rounded-full" style={{ background: MARK[o] }} />
                  {NAME[o]}
                </dt>
                <dd className="font-display text-[22px] font-bold tabular text-trung">{counts[o]}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="mb-1.5 text-[14px] font-semibold text-trung">Cầu hạt (số là tổng điểm)</h3>
            <BeadRoad history={history} />
          </div>
          <div>
            <h3 className="mb-1.5 text-[14px] font-semibold text-trung">Đại lộ Tài Xỉu</h3>
            <BigRoad history={history} />
          </div>
        </div>
      ) : tab === 'chart' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-trung">Tổng 3 viên, {recent.length} phiên gần nhất</h3>
          </div>
          <Legend />
          <TotalChart history={recent} hover={hover} setHover={setHover} />
          <div>
            <h3 className="mb-1 text-[14px] font-semibold text-trung">Từng viên</h3>
            {([0, 1, 2] as const).map((i) => (
              <DieChart key={i} idx={i} history={recent} hover={hover} setHover={setHover} />
            ))}
          </div>
          <div>
            <h3 className="mb-2 text-[14px] font-semibold text-trung">Mặt nào ra bao nhiêu lần (cả cầu)</h3>
            <FaceBars history={history} />
          </div>
        </div>
      ) : (
        <HonestTips
          facts={[
            { label: 'Tài', value: counts.tai },
            { label: 'Xỉu', value: counts.xiu },
            { label: 'Bão', value: counts.triple },
          ]}
          streak={streak}
          edges={edges.map((e) => ({ ...e, best: e.edge === minEdge }))}
          note="Ba viên xúc xắc không nhớ phiên trước. Định trước số vàng chơi, hết thì nghỉ; chơi cho vui sau giờ học thôi."
        />
      )}
    </div>
  );
}
