import { describe, expect, it } from 'vitest';
import { getAlerts } from '../../src/coach/alerts';
import { computeHintSync } from '../../src/coach/hint';
import { evaluateHumanMoveSync, gradeFromDiff } from '../../src/coach/moveRating';
import { DEFAULT_RULES, createCustomState, toPlayerView } from '../../src/engine';
import { C } from '../helpers';

describe('Huấn luyện viên (HLV) — chỉ dùng PlayerView', () => {
  it('gợi ý và cảnh báo không đổi khi bài ẩn của đối thủ bị hoán đổi', () => {
    const s1 = createCustomState({
      rules: DEFAULT_RULES,
      hands: [
        C('3S 4S 5S 7C 9D KH 2H'),
        C('6C 8C 10C JC QC AC 2S'),
        C('3D 5D 7D 8D 10D JD AD'),
        C('4H 6H 8H 9H JH QH KD'),
      ],
      turn: 0,
    });
    const s2 = createCustomState({
      rules: DEFAULT_RULES,
      hands: [
        C('3S 4S 5S 7C 9D KH 2H'),
        C('3D 5D 7D 8D 10D JD AD'),
        C('4H 6H 8H 9H JH QH KD'),
        C('6C 8C 10C JC QC AC 2S'),
      ],
      turn: 0,
    });
    const v1 = toPlayerView(s1, 0);
    const v2 = toPlayerView(s2, 0);
    const names = ['Bạn', 'Anh Ba', 'Cô Tư', 'Chú Sáu'];

    const h1 = computeHintSync(v1, names, { seed: 42, samples: 12 });
    const h2 = computeHintSync(v2, names, { seed: 42, samples: 12 });
    expect(h1.move).toEqual(h2.move);
    expect(h1.plan).toBe(h2.plan);

    expect(getAlerts(v1, names)).toEqual(getAlerts(v2, names));
  });

  it('cảnh báo khi đối thủ báo 1 lá và nhận biết quân cái 2♥', () => {
    const s = createCustomState({
      rules: DEFAULT_RULES,
      hands: [C('4S 9C 2H'), C('7D'), C('8S 10S'), C('JS QS')],
      turn: 0,
    });
    const alerts = getAlerts(toPlayerView(s, 0), ['Bạn', 'Anh Ba', 'Cô Tư', 'Chú Sáu']);
    expect(alerts.some((a) => a.severity === 'warn' && a.text.includes('Anh Ba') && a.text.includes('báo 1 lá'))).toBe(true);
    expect(alerts.some((a) => a.id === 'master' && a.text.includes('2♥'))).toBe(true);
  });

  it('chấm nước đi theo đúng ngưỡng config', () => {
    expect(gradeFromDiff(0.001)).toBe('best');
    expect(gradeFromDiff(0.015)).toBe('good');
    expect(gradeFromDiff(0.04)).toBe('ok');
    expect(gradeFromDiff(0.09)).toBe('inaccurate');
    expect(gradeFromDiff(0.2)).toBe('blunder');
  });

  it('chấm nước đi hợp lệ duy nhất là Tốt nhất và phát hiện nước sai lầm rõ rệt', () => {
    const forced = createCustomState({
      rules: DEFAULT_RULES,
      hands: [C('2H'), C('AS KS'), C('3D 4D'), C('5C 6C')],
      turn: 0,
      current: { by: 1, cards: C('2D') },
    });
    const r1 = evaluateHumanMoveSync(toPlayerView(forced, 0), { type: 'play', cards: C('2H') }, 0, { samples: 10 });
    expect(['best', 'good']).toContain(r1.grade);

    // Đang có 2♥ thắng chắc trong lượt này (đè 2♠ rồi đánh lá cuối 3♣ về Nhất), nếu bỏ lượt là sai lầm
    const winNow = createCustomState({
      rules: DEFAULT_RULES,
      hands: [C('2H 3C'), C('4S'), C('5S 6S'), C('7S 8S')],
      turn: 0,
      current: { by: 1, cards: C('2S') },
    });
    const rBad = evaluateHumanMoveSync(toPlayerView(winNow, 0), { type: 'pass' }, 1, { samples: 16, seed: 9 });
    expect(['inaccurate', 'blunder']).toContain(rBad.grade);
  });
});
