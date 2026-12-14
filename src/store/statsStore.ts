import { create } from 'zustand';
import { syncTienLenToBackend } from '../api/client';
import type { BotLevel } from '../ai/types';
import type { Card } from '../engine/cards';
import type { RulesConfig } from '../engine/rules.config';
import type { GameResult, HistoryEntry, Move } from '../engine/types';
import { KEYS, loadJSON, saveJSON } from './storage';

export type MoveGrade = 'best' | 'good' | 'ok' | 'inaccurate' | 'blunder';

export interface MoveEvaluation {
  moveIndex: number;
  grade: MoveGrade;
  winRateDiff: number;
  playedWinRate: number;
  bestWinRate: number;
  bestMove: Move;
  reason: string;
  mistakeTag?: string;
}

export interface GameRecord {
  id: string;
  time: number;
  seed: number;
  rules: RulesConfig;
  botLevel: BotLevel;
  names: string[];
  initialHands: Card[][];
  history: HistoryEntry[];
  result: GameResult;
  moveReasons: Record<number, { reasons: string[]; plan?: string; winRate?: number }>;
  evaluations: MoveEvaluation[];
  accuracy: number | null;
}

export interface TienLenStats {
  games: number;
  wins: number;
  places: [number, number, number, number];
  currentStreak: number;
  bestStreak: number;
  totalChops: number;
  totalCong: number;
  totalInstantWins: number;
  accuracySum: number;
  accuracyGames: number;
  mistakeCounts: Record<string, number>;
}

const EMPTY_STATS: TienLenStats = {
  games: 0,
  wins: 0,
  places: [0, 0, 0, 0],
  currentStreak: 0,
  bestStreak: 0,
  totalChops: 0,
  totalCong: 0,
  totalInstantWins: 0,
  accuracySum: 0,
  accuracyGames: 0,
  mistakeCounts: {},
};

const RECORDS_LIMIT = 20;

interface StatsStore {
  stats: TienLenStats;
  records: GameRecord[];
  recordGame: (r: GameRecord) => void;
  updateRecordReview: (id: string, evaluations: MoveEvaluation[], accuracy: number) => void;
  hydrate: (stats: TienLenStats | null, records: GameRecord[]) => void;
  reset: () => void;
}

export function accuracyFromEvals(evals: readonly MoveEvaluation[]): number | null {
  if (!evals.length) return null;
  const pts: Record<MoveGrade, number> = { best: 100, good: 95, ok: 80, inaccurate: 55, blunder: 20 };
  const sum = evals.reduce((a, e) => a + pts[e.grade], 0);
  return Math.round(sum / evals.length);
}

function loadStats(): TienLenStats {
  const raw = loadJSON<Partial<TienLenStats>>(KEYS.tlStats, {});
  return {
    ...EMPTY_STATS,
    ...raw,
    places: Array.isArray(raw.places) && raw.places.length === 4 ? (raw.places as [number, number, number, number]) : [0, 0, 0, 0],
    mistakeCounts: raw.mistakeCounts && typeof raw.mistakeCounts === 'object' ? raw.mistakeCounts : {},
  };
}

function loadRecords(): GameRecord[] {
  const raw = loadJSON<GameRecord[]>(KEYS.tlRecords, []);
  return Array.isArray(raw) ? raw.slice(0, RECORDS_LIMIT) : [];
}

export const useStats = create<StatsStore>((set, get) => ({
  stats: loadStats(),
  records: loadRecords(),

  recordGame: (rec) => {
    const prev = get().stats;
    const myPlace = rec.result.ranking.indexOf(0);
    const won = myPlace === 0;
    const places: [number, number, number, number] = [...prev.places];
    if (myPlace >= 0 && myPlace < 4) places[myPlace]++;

    const currentStreak = won ? prev.currentStreak + 1 : 0;
    const bestStreak = Math.max(prev.bestStreak, currentStreak);
    const myChops = rec.result.events.filter((e) => e.kind === 'chop' && e.to === 0).length;
    const myCong = rec.result.cong.includes(0) ? 1 : 0;
    const myInstant = rec.result.instantWin?.player === 0 ? 1 : 0;

    const mistakeCounts = { ...prev.mistakeCounts };
    for (const ev of rec.evaluations) {
      if (ev.mistakeTag && (ev.grade === 'inaccurate' || ev.grade === 'blunder')) {
        mistakeCounts[ev.mistakeTag] = (mistakeCounts[ev.mistakeTag] ?? 0) + 1;
      }
    }

    const nextStats: TienLenStats = {
      games: prev.games + 1,
      wins: prev.wins + (won ? 1 : 0),
      places,
      currentStreak,
      bestStreak,
      totalChops: prev.totalChops + myChops,
      totalCong: prev.totalCong + myCong,
      totalInstantWins: prev.totalInstantWins + myInstant,
      accuracySum: prev.accuracySum + (rec.accuracy ?? 0),
      accuracyGames: prev.accuracyGames + (rec.accuracy !== null ? 1 : 0),
      mistakeCounts,
    };

    const nextRecords = [rec, ...get().records.filter((x) => x.id !== rec.id)].slice(0, RECORDS_LIMIT);
    saveJSON(KEYS.tlStats, nextStats);
    saveJSON(KEYS.tlRecords, nextRecords);
    syncTienLenToBackend(nextStats, nextRecords);
    set({ stats: nextStats, records: nextRecords });
  },

  updateRecordReview: (id, evaluations, accuracy) => {
    const existing = get().records.find((r) => r.id === id);
    if (!existing) return;
    const prevHadAcc = existing.accuracy !== null;
    const nextRecords = get().records.map((r) => (r.id === id ? { ...r, evaluations, accuracy } : r));
    saveJSON(KEYS.tlRecords, nextRecords);

    if (!prevHadAcc) {
      const s = get().stats;
      const mistakeCounts = { ...s.mistakeCounts };
      for (const ev of evaluations) {
        if (ev.mistakeTag && (ev.grade === 'inaccurate' || ev.grade === 'blunder')) {
          mistakeCounts[ev.mistakeTag] = (mistakeCounts[ev.mistakeTag] ?? 0) + 1;
        }
      }
      const nextStats: TienLenStats = {
        ...s,
        accuracySum: s.accuracySum + accuracy,
        accuracyGames: s.accuracyGames + 1,
        mistakeCounts,
      };
      saveJSON(KEYS.tlStats, nextStats);
      syncTienLenToBackend(nextStats, nextRecords);
      set({ records: nextRecords, stats: nextStats });
    } else {
      syncTienLenToBackend(get().stats, nextRecords);
      set({ records: nextRecords });
    }
  },

  hydrate: (stats, records) => {
    const cur = get();
    const nextStats = stats && stats.games >= cur.stats.games ? stats : cur.stats;
    const mergedMap = new Map<string, GameRecord>();
    for (const r of [...cur.records, ...(records ?? [])]) mergedMap.set(r.id, r);
    const nextRecords = [...mergedMap.values()].sort((a, b) => b.time - a.time).slice(0, RECORDS_LIMIT);
    saveJSON(KEYS.tlStats, nextStats);
    saveJSON(KEYS.tlRecords, nextRecords);
    set({ stats: nextStats, records: nextRecords });
  },

  reset: () => {
    saveJSON(KEYS.tlStats, EMPTY_STATS);
    saveJSON(KEYS.tlRecords, []);
    syncTienLenToBackend(EMPTY_STATS, []);
    set({ stats: EMPTY_STATS, records: [] });
  },
}));
