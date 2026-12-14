import { useState } from 'react';
import type { BacTable, CoupRecord } from '../tableLogic';
import { HistoryPanel } from './HistoryPanel';
import { RoadsPanel } from './RoadsPanel';
import { ShoeStatsPanel } from './ShoeStatsPanel';

export type SidebarTab = 'roads' | 'stats' | 'history';

/** Thanh bên Baccarat: Bảng cầu (5 cầu + Hỏi Cái/Con) · Thống kê shoe · Lịch sử 100 ván. */
export function BaccaratSidebar({
  table,
  ask,
  onAsk,
  onExpandRoads,
  onSelectCoup,
}: {
  table: BacTable;
  ask: 'B' | 'P' | null;
  onAsk: (a: 'B' | 'P' | null) => void;
  onExpandRoads?: () => void;
  onSelectCoup: (r: CoupRecord) => void;
}) {
  const [tab, setTab] = useState<SidebarTab>('roads');

  const tabs: { id: SidebarTab; label: string }[] = [
    { id: 'roads', label: 'Bảng cầu' },
    { id: 'stats', label: 'Thống kê' },
    { id: 'history', label: `Lịch sử (${table.history.length})` },
  ];

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-amber-300/30 bg-black/45 p-[clamp(6px,1vmin,10px)]">
      <div className="mb-1.5 grid shrink-0 grid-cols-3 gap-1 rounded-xl bg-black/40 p-0.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[30px] truncate rounded-lg px-1 text-[clamp(9px,1.5vmin,11px)] font-bold transition ${
              tab === t.id ? 'bg-amber-400 text-amber-950' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {tab === 'roads' && <RoadsPanel results={table.results} ask={ask} onAsk={onAsk} onExpand={onExpandRoads} />}
        {tab === 'stats' && <ShoeStatsPanel table={table} />}
        {tab === 'history' && <HistoryPanel table={table} onSelect={onSelectCoup} />}
      </div>
    </div>
  );
}
