import type { Card } from '../engine/cards';
import type { Combo } from '../engine/combos';
import type { Move, PlayerId } from '../engine/types';

export type BotLevel = 'novice' | 'medium' | 'hard' | 'expert';
export type Personality = 'cautious' | 'balanced' | 'aggressive';

export const LEVEL_LABELS: Record<BotLevel, string> = {
  novice: 'Tập sự',
  medium: 'Trung bình',
  hard: 'Khó',
  expert: 'Cao thủ',
};

export const PERSONALITY_LABELS: Record<Personality, string> = {
  cautious: 'Thận trọng',
  balanced: 'Cân bằng',
  aggressive: 'Máu lửa',
};

export interface BotProfile {
  level: BotLevel;
  personality: Personality;
}

export interface BotDecision {
  move: Move;
  /** 1–3 câu tiếng Việt: vì sao đánh nước này. */
  reasons: string[];
  /** Cách xếp bài hiện tại. */
  plan: string;
  /** Tỉ lệ về Nhất ước tính 0..1 (cấp Khó trở lên). */
  winRate?: number;
  alternatives?: { move: Move; winRate: number }[];
  /** Câu nói vui ngắn (tuỳ chọn). */
  chat?: string;
}

/** Lý do (đặc trưng nước đi) → dùng để sinh lời giải thích. */
export type Reason =
  | { t: 'first'; combo: Combo; required: Card }
  | { t: 'leadLast'; combo: Combo }
  | { t: 'leadWeakest'; combo: Combo }
  | { t: 'pathToWin'; combo: Combo; remaining: number }
  | { t: 'blockBaoLead'; combo: Combo; who: PlayerId[]; forcedSingle: boolean }
  | { t: 'avoidPairLead'; combo: Combo; who: PlayerId[] }
  | { t: 'beat'; combo: Combo; top: Combo; exactGroup: boolean }
  | { t: 'useTwo'; combo: Combo; why: 'regain' | 'endgame' | 'danger' | 'only' }
  | { t: 'chop'; combo: Combo; top: Combo; value: number }
  | { t: 'blockBaoBeat'; combo: Combo; who: PlayerId[] }
  | { t: 'master'; combo: Combo }
  | { t: 'avoidBreak'; combo: Combo }
  | { t: 'keep'; items: Combo[] }
  | { t: 'passNoBeat' }
  | { t: 'passKeep'; best: Combo | null }
  | { t: 'passKeepTwo'; two: Combo }
  | { t: 'passLeaderOut'; who: PlayerId }
  | { t: 'random' }
  | { t: 'forgotChop' }
  | { t: 'mc'; winRate: number; samples: number; second?: { move: Move; winRate: number } };

export interface DecideOptions {
  /** Tên hiển thị theo chỉ số người chơi (để viết lời giải thích). */
  names?: string[];
  seed?: number;
  /** Ngân sách thời gian (ms) cho Cao thủ. */
  budgetMs?: number;
  /** Số mẫu cố định (thay cho ngân sách thời gian; dùng trong test). */
  samples?: number;
}
