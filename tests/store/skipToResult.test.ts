import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, applyMove, createCustomState, parseCards } from '../../src/engine';
import { useTienLen } from '../../src/store/gameStore';

const C = (s: string) => parseCards(s.trim().split(/\s+/));

describe('Tiến Lên: skipToResult sau khi người chơi về Nhất / Nhì', () => {
  it('không cho bỏ qua khi người chơi chưa hết bài', () => {
    useTienLen.getState().openTable({ numPlayers: 4, botLevel: 'medium', endMode: 'ranking', bet: 1000, mode: 'quick' }, 100_000, null);
    useTienLen.getState().startGame(42);
    const before = useTienLen.getState().game!;
    expect(before.phase).toBe('playing');
    expect(before.out[0]).toBe(false);

    useTienLen.getState().skipToResult(false);
    expect(useTienLen.getState().game?.phase).toBe('playing');
    useTienLen.getState().closeTable();
  });

  it('khi bạn đã về Nhất ở ván 4 người: skipToResult(false) kết thúc ván ngay và hiện kết quả', () => {
    useTienLen.getState().openTable({ numPlayers: 4, botLevel: 'medium', endMode: 'ranking', bet: 1000, mode: 'quick' }, 100_000, null);
    let g = createCustomState({
      rules: { ...DEFAULT_RULES, numPlayers: 4, endMode: 'ranking' },
      hands: [C('AS'), C('3S 5C 7D 9H'), C('4S 6C 8D 10H'), C('5S 7C 9D JH')],
      turn: 0,
    });
    g = applyMove(g, 0, { type: 'play', cards: C('AS') });
    expect(g.phase).toBe('playing');
    expect(g.finished).toEqual([0]);
    expect(g.out[0]).toBe(true);

    const totalBefore = useTienLen.getState().seats.reduce((a, s) => a + s.gold, 0);
    useTienLen.setState({ game: g, paidEvents: g.coinEvents.length, showResult: false });

    useTienLen.getState().skipToResult(false);
    const st = useTienLen.getState();
    expect(st.game?.phase).toBe('ended');
    expect(st.game?.result?.ranking[0]).toBe(0);
    expect(st.showResult).toBe(true);
    expect(st.seats.reduce((a, s) => a + s.gold, 0)).toBe(totalBefore);
    useTienLen.getState().closeTable();
  });

  it('skipToResult(true) kết thúc ván hiện tại và chia ngay ván mới', () => {
    useTienLen.getState().openTable({ numPlayers: 4, botLevel: 'medium', endMode: 'ranking', bet: 1000, mode: 'quick' }, 100_000, null);
    let g2 = createCustomState({
      rules: { ...DEFAULT_RULES, numPlayers: 4, endMode: 'ranking' },
      hands: [C('AS'), C('3S 5C 7D 9H'), C('4S 6C 8D 10H'), C('5S 7C 9D JH')],
      turn: 0,
    });
    g2 = applyMove(g2, 0, { type: 'play', cards: C('AS') });
    useTienLen.setState({ game: g2, paidEvents: g2.coinEvents.length, showResult: false });

    useTienLen.getState().skipToResult(true);
    const st = useTienLen.getState();
    expect(st.gamesPlayed).toBeGreaterThanOrEqual(1);
    expect(st.game).not.toBeNull();
    expect(st.game?.seed).not.toBe(g2.seed);
    expect(st.showResult).toBe(false);
    useTienLen.getState().closeTable();
  });
});
