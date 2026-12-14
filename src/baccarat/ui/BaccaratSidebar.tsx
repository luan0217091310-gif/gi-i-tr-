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
    <div className="surface flex h-full flex-col overflow-hidden p-3">
      <div className="mb-3 flex shrink-0 gap-1 border-b border-line/[0.08]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[40px] flex-1 truncate border-b-2 px-2 text-[13px] font-semibold transition ${
              tab === t.id ? 'border-vang text-trung' : 'border-transparent text-tro hover:text-trung'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
        {tab === 'roads' && <RoadsPanel results={table.results} ask={ask} onAsk={onAsk} onExpand={onExpandRoads} />}
        {tab === 'stats' && <ShoeStatsPanel table={table} />}
        {tab === 'history' && <HistoryPanel table={table} onSelect={onSelectCoup} />}
      </div>
    </div>
  );
}
