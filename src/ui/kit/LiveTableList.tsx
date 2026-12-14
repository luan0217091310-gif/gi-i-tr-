import { type ReactNode, useEffect, useState } from 'react';
import { type LiveTableSummaryItem, apiListLiveTables } from '../../api/client';
import { shortGold } from '../format';
import { Icon } from './Icon';

/** Hỏi server danh sách bàn live của một game, làm mới mỗi 1,5 giây. */
export function useLiveTables(game: 'baccarat' | 'taixiu') {
  const [tables, setTables] = useState<LiveTableSummaryItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const r = await apiListLiveTables();
      if (!alive) return;
      if (r.ok && r.data) {
        setTables(r.data.filter((t) => t.def.game === game));
        setErr(null);
      } else {
        setErr(r.error ?? 'Không tải được danh sách bàn. Máy chủ có thể đang tắt.');
        setTables((prev) => prev ?? []);
      }
    };
    void load();
    const id = setInterval(() => void load(), 1500);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [game]);
  return { tables, err };
}

export type Tone = 'son' | 'cham' | 'ngoc' | 'vang';
const TONE_BG: Record<Tone, string> = { son: 'bg-son', cham: 'bg-cham', ngoc: 'bg-ngoc', vang: 'bg-vang' };

/** Dải kết quả gần nhất: chấm màu, kèm chú thích bằng chữ để không chỉ dựa vào màu. */
export function ResultStrip({ items, legend, label }: { items: { key: string | number; tone: Tone; title: string }[]; legend: { tone: Tone; label: string; count: number }[]; label: string }) {
  if (items.length === 0) return <p className="text-sm text-tro">Cầu mới, chưa có ván nào.</p>;
  return (
    <div>
      <div className="flex flex-wrap gap-[5px]" role="img" aria-label={label}>
        {items.map((it) => (
          <span key={it.key} title={it.title} className={`h-[14px] w-[14px] rounded-full ${TONE_BG[it.tone]}`} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-tro">
        {legend.map((l) => (
          <span key={l.label} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${TONE_BG[l.tone]}`} />
            {l.label} <b className="font-semibold tabular text-trung">{l.count}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

export function PhaseText({ phase, sec, labels }: { phase: string; sec: number; labels: { betting: string; action: string; reveal: string } }) {
  if (phase === 'betting')
    return (
      <span className="flex items-center gap-1.5 text-[14px] font-semibold text-ngoc-sang">
        <span className="h-2 w-2 rounded-full bg-ngoc-sang blink" />
        {labels.betting}, còn <span className="tabular">{sec}</span> giây
      </span>
    );
  return (
    <span className="flex items-center gap-1.5 text-[14px] text-tro">
      <Icon name="clock" size={15} />
      {phase === 'action' ? labels.action : labels.reveal}
    </span>
  );
}

export function LiveTableRow({
  item,
  badge,
  strip,
  phaseLabels,
  roundWord,
  onEnter,
}: {
  item: LiveTableSummaryItem;
  badge?: string;
  strip: ReactNode;
  phaseLabels: { betting: string; action: string; reveal: string };
  roundWord: string;
  onEnter: () => void;
}) {
  const { def, clock, playersOnline } = item;
  return (
    <li className="grid gap-4 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] sm:items-center sm:px-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="font-display text-[24px] font-bold leading-none text-trung">{def.name}</h3>
          {badge && <span className="text-[13px] text-tro">{badge}</span>}
        </div>
        <p className="mt-2 text-[14px] text-tro">
          Cược <span className="font-semibold tabular text-trung">{shortGold(def.minBet)}</span> đến{' '}
          <span className="font-semibold tabular text-trung">{shortGold(def.maxBet)}</span>
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <PhaseText phase={clock.phase} sec={clock.phaseRemainingSec} labels={phaseLabels} />
          <span className="text-[13px] text-tro">
            {roundWord} <span className="tabular">{clock.roundInShoe}</span>/{clock.roundsPerShoe}
          </span>
          {playersOnline > 0 && (
            <span className="flex items-center gap-1 text-[13px] text-tro">
              <Icon name="eye" size={14} />
              {playersOnline} đang xem
            </span>
          )}
        </div>
      </div>
      <div className="min-w-0">{strip}</div>
      <button type="button" onClick={onEnter} className="btn-primary min-h-[48px] rounded-xl px-6 font-bold">
        Vào bàn
      </button>
    </li>
  );
}
