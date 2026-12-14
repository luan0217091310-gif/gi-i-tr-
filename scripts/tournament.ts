/**
 * Đấu giải: 4 cấp độ ngồi chung bàn, xoay vòng chỗ ngồi; báo cáo tỉ lệ về Nhất.
 * Chạy: npm run tournament -- --games 1000 --samples 40
 */
import type { BotLevel } from '../src/ai/types';
import { playGame } from './selfplay';

export interface TournamentReport {
  games: number;
  firsts: Record<BotLevel, number>;
  avgPlace: Record<BotLevel, number>;
  ms: number;
}

const LEVELS: BotLevel[] = ['novice', 'medium', 'hard', 'expert'];
const PERMS: number[][] = [];
(function perms(prefix: number[], rest: number[]) {
  if (!rest.length) PERMS.push(prefix);
  rest.forEach((x, i) => perms([...prefix, x], [...rest.slice(0, i), ...rest.slice(i + 1)]));
})([], [0, 1, 2, 3]);

export function runTournament(games: number, expertSamples: number, seedBase = 77_000): TournamentReport {
  const firsts = { novice: 0, medium: 0, hard: 0, expert: 0 } as Record<BotLevel, number>;
  const placeSum = { novice: 0, medium: 0, hard: 0, expert: 0 } as Record<BotLevel, number>;
  const t0 = Date.now();
  for (let g = 0; g < games; g++) {
    const perm = PERMS[g % PERMS.length];
    const seats = perm.map((i) => LEVELS[i]);
    const s = playGame({
      seed: seedBase + g,
      profiles: seats.map((level) => ({ level, personality: 'balanced' as const })),
      expertSamples,
    });
    const r = s.result;
    if (!r) continue;
    firsts[seats[r.ranking[0]]]++;
    r.ranking.forEach((p, place) => {
      placeSum[seats[p]] += place + 1;
    });
  }
  const avgPlace = Object.fromEntries(LEVELS.map((l) => [l, placeSum[l] / games])) as Record<BotLevel, number>;
  return { games, firsts, avgPlace, ms: Date.now() - t0 };
}

const isMain = typeof process !== 'undefined' && process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/tournament.ts');
if (isMain) {
  const arg = (name: string, def: number) => {
    const i = process.argv.indexOf(`--${name}`);
    return i >= 0 ? Number(process.argv[i + 1]) : def;
  };
  const games = arg('games', 1000);
  const samples = arg('samples', 40);
  const rep = runTournament(games, samples, arg('seed', 77_000));
  console.log(`Đấu giải ${rep.games} ván (Cao thủ dùng ${samples} mẫu/nước), ${(rep.ms / 1000).toFixed(1)} giây`);
  for (const l of LEVELS) {
    console.log(
      `${l.padEnd(8)} về Nhất ${String(rep.firsts[l]).padStart(4)} (${((100 * rep.firsts[l]) / rep.games).toFixed(1)}%)  hạng TB ${rep.avgPlace[l].toFixed(2)}`,
    );
  }
}
