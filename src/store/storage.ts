/** localStorage bọc try/catch: lỗi đọc/ghi không bao giờ làm hỏng app. */
export function loadJSON<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch {
    /* bỏ qua */
  }
}

export const KEYS = {
  settings: 'tlt.settings.v1',
  wallet: 'tlt.wallet.v1',
  tlSession: 'tlt.tienlen.session.v1',
  tlStats: 'tlt.tienlen.stats.v1',
  tlRecords: 'tlt.tienlen.records.v1',
  puzzles: 'tlt.puzzles.v1',
  lessons: 'tlt.lessons.v1',
  bacSession: 'tlt.baccarat.session.v1',
  bacHistory: 'tlt.baccarat.history.v1',
  bacShoes: 'tlt.baccarat.shoes.v1',
  edgeCache: 'tlt.baccarat.edge.v1',
} as const;
