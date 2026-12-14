import { describe, expect, it } from 'vitest';
import { playGame } from '../../scripts/selfplay';
import { buildTimeline, evaluateRecordMovesSync, findTurningMoments, reviewSummaryAdvice } from '../../src/coach/review';
import { DEFAULT_RULES } from '../../src/engine';
import type { GameRecord } from '../../src/store/statsStore';

describe('Xem lại ván (review)', () => {
  it('dựng lại toàn bộ dòng thời gian ván đã đấu và chấm nước đi', () => {
    const end = playGame({
      seed: 2025,
      profiles: [
        { level: 'medium', personality: 'balanced' },
        { level: 'medium', personality: 'balanced' },
        { level: 'medium', personality: 'cautious' },
        { level: 'medium', personality: 'aggressive' },
      ],
      rules: DEFAULT_RULES,
    });
    expect(end.result).not.toBeNull();
    const rec: GameRecord = {
      id: 'test-1',
      time: Date.now(),
      seed: 2025,
      rules: DEFAULT_RULES,
      botLevel: 'medium',
      names: ['Bạn', 'Anh Ba', 'Cô Tư', 'Chú Sáu'],
      initialHands: end.initialHands,
      history: end.history,
      result: end.result!,
      moveReasons: {},
      evaluations: [],
      accuracy: null,
    };

    const frames = buildTimeline(rec);
    expect(frames.length).toBeGreaterThan(5);
    expect(frames[0].state.hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
    expect(frames[frames.length - 1].state.phase).toBe('ended');

    const { evaluations, accuracy } = evaluateRecordMovesSync(rec);
    expect(evaluations.length).toBeGreaterThan(0);
    expect(accuracy).toBeGreaterThanOrEqual(0);
    expect(accuracy).toBeLessThanOrEqual(100);

    const moments = findTurningMoments(frames, evaluations);
    expect(moments.length).toBeLessThanOrEqual(3);
    expect(reviewSummaryAdvice(accuracy, evaluations).length).toBeGreaterThan(10);
  });
});
