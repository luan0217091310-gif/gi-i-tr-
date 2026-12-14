import { create } from 'zustand';
import { syncBaccaratStudy, syncLessonDone, syncPuzzleSolved } from '../api/client';
import { KEYS, loadJSON, saveJSON } from './storage';

interface LearningStore {
  lessonsDone: number[];
  puzzlesSolved: string[];
  baccaratCoupsStudied: number;
  markLessonDone: (id: number) => void;
  markPuzzleSolved: (id: string) => void;
  recordBaccaratStudy: () => void;
  hydrate: (data: { lessonsDone?: number[]; puzzlesSolved?: string[]; baccaratCoupsStudied?: number }) => void;
}

function loadLessons(): number[] {
  const raw = loadJSON<{ done?: number[] }>(KEYS.lessons, {});
  return Array.isArray(raw.done) ? raw.done : [];
}

function loadPuzzles(): string[] {
  const raw = loadJSON<{ solved?: string[] }>(KEYS.puzzles, {});
  return Array.isArray(raw.solved) ? raw.solved : [];
}

export const useLearning = create<LearningStore>((set, get) => ({
  lessonsDone: loadLessons(),
  puzzlesSolved: loadPuzzles(),
  baccaratCoupsStudied: 0,

  markLessonDone: (id) => {
    const cur = get().lessonsDone;
    if (cur.includes(id)) return;
    const next = [...cur, id].sort((a, b) => a - b);
    set({ lessonsDone: next });
    saveJSON(KEYS.lessons, { done: next });
    syncLessonDone(id);
  },

  markPuzzleSolved: (id) => {
    const cur = get().puzzlesSolved;
    if (cur.includes(id)) return;
    const next = [...cur, id];
    set({ puzzlesSolved: next });
    saveJSON(KEYS.puzzles, { solved: next });
    syncPuzzleSolved(id);
  },

  recordBaccaratStudy: () => {
    set((s) => ({ baccaratCoupsStudied: s.baccaratCoupsStudied + 1 }));
    syncBaccaratStudy();
  },

  hydrate: (data) => {
    const curL = get().lessonsDone;
    const curP = get().puzzlesSolved;
    const mergedL = [...new Set([...curL, ...(data.lessonsDone ?? [])])].sort((a, b) => a - b);
    const mergedP = [...new Set([...curP, ...(data.puzzlesSolved ?? [])])];
    const studied = Math.max(get().baccaratCoupsStudied, data.baccaratCoupsStudied ?? 0);
    set({ lessonsDone: mergedL, puzzlesSolved: mergedP, baccaratCoupsStudied: studied });
    saveJSON(KEYS.lessons, { done: mergedL });
    saveJSON(KEYS.puzzles, { solved: mergedP });
  },
}));
