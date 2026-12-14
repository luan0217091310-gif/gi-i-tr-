import type { GameId } from './wallet.config';
import type { BalancePoint, SessionRecord } from './walletLogic';

export interface GameSummary {
  sessions: number;
  games: number;
  profit: number;
  best: number;
  worst: number;
}

export function summarize(history: SessionRecord[], game?: GameId): GameSummary {
  const list = game ? history.filter((h) => h.game === game) : history;
  return {
    sessions: list.length,
    games: list.reduce((a, h) => a + h.games, 0),
    profit: list.reduce((a, h) => a + h.profit, 0),
    best: list.length ? Math.max(...list.map((h) => h.profit)) : 0,
    worst: list.length ? Math.min(...list.map((h) => h.profit)) : 0,
  };
}

/** Rút gọn chuỗi số dư cho biểu đồ (tối đa `max` điểm). */
export function downsample(series: BalancePoint[], max = 120): BalancePoint[] {
  if (series.length <= max) return series;
  const step = series.length / max;
  const out: BalancePoint[] = [];
  for (let i = 0; i < max; i++) out.push(series[Math.floor(i * step)]);
  out[out.length - 1] = series[series.length - 1];
  return out;
}

export function formatDateTime(t: number): string {
  const d = new Date(t);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
