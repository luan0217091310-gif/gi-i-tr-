import { describe, expect, it } from 'vitest';
import {
  type DerivedColor,
  askNext,
  buildAllRoads,
  buildBeadPlate,
  buildBigRoad,
  buildDerivedSequence,
} from '../../src/baccarat/roads/roads';
import type { RoadEntry } from '../../src/baccarat/tableLogic';

function entriesFrom(s: string, opts: { playerPairAt?: number[]; bankerPairAt?: number[]; naturalAt?: number[] } = {}): RoadEntry[] {
  return s
    .trim()
    .split(/\s+/)
    .map((w, i) => ({
      winner: w as 'B' | 'P' | 'T',
      playerTotal: w === 'P' ? 8 : 5,
      bankerTotal: w === 'B' ? 8 : 5,
      playerPair: opts.playerPairAt?.includes(i) ?? false,
      bankerPair: opts.bankerPairAt?.includes(i) ?? false,
      natural: opts.naturalAt?.includes(i) ?? false,
    }));
}

const toVN = (seq: readonly DerivedColor[]) => seq.map((c) => (c === 'R' ? 'Đ' : 'X')).join(' ');

describe('Bảng cầu Baccarat (B4)', () => {
  const SPEC_SEQ = 'T B B T P P P B P B B B B B B B P';

  it('Đại lộ khớp đúng toạ độ, hoà và đuôi rồng', () => {
    const big = buildBigRoad(entriesFrom(SPEC_SEQ));
    const coords = big.cells.map((c) => `${c.winner}(${c.col},${c.row})${c.ties ? `+${c.ties}T` : ''}`);
    expect(coords).toEqual([
      'B(0,0)+1T',
      'B(0,1)+1T',
      'P(1,0)',
      'P(1,1)',
      'P(1,2)',
      'B(2,0)',
      'P(3,0)',
      'B(4,0)',
      'B(4,1)',
      'B(4,2)',
      'B(4,3)',
      'B(4,4)',
      'B(4,5)',
      'B(5,5)', // đuôi rồng
      'P(5,0)',
    ]);
  });

  it('Đại nhãn tử, Tiểu lộ, Gián lộ khớp quy ước Đ/X', () => {
    const big = buildBigRoad(entriesFrom(SPEC_SEQ));
    expect(toVN(buildDerivedSequence(big.colLengths, 1))).toBe('Đ X X X Đ X Đ Đ Đ Đ Đ X');
    expect(toVN(buildDerivedSequence(big.colLengths, 2))).toBe('X X X Đ Đ Đ Đ Đ X');
    expect(toVN(buildDerivedSequence(big.colLengths, 3))).toBe('X Đ Đ X Đ Đ Đ X');
  });

  it('Hỏi Cái → X Đ Đ; Hỏi Con → Đ X X', () => {
    const entries = entriesFrom(SPEC_SEQ);
    const askB = askNext(entries, 'B');
    const askP = askNext(entries, 'P');
    expect([askB.bigEye, askB.small, askB.cockroach].map((c) => (c === 'R' ? 'Đ' : 'X')).join(' ')).toBe('X Đ Đ');
    expect([askP.bigEye, askP.small, askP.cockroach].map((c) => (c === 'R' ? 'Đ' : 'X')).join(' ')).toBe('Đ X X');
  });

  it('Bảng hạt (Châu Bàn Tử) xếp 6 hàng mỗi cột và giữ dấu đôi/natural', () => {
    const entries = entriesFrom('B P T B P P B', { playerPairAt: [1], bankerPairAt: [3], naturalAt: [0] });
    const bead = buildBeadPlate(entries);
    expect(bead.map((c) => [c.col, c.row, c.entry.winner])).toEqual([
      [0, 0, 'B'],
      [0, 1, 'P'],
      [0, 2, 'T'],
      [0, 3, 'B'],
      [0, 4, 'P'],
      [0, 5, 'P'],
      [1, 0, 'B'],
    ]);
    expect(bead[0].entry.natural).toBe(true);
    expect(bead[1].entry.playerPair).toBe(true);
    expect(bead[3].entry.bankerPair).toBe(true);
  });

  it('hai đuôi rồng liên tiếp không đè lên nhau (ô dưới bị chiếm → rẽ phải)', () => {
    // 7 lần B → B(0,0)..B(0,5), B(1,5); tiếp theo 6 lần P → P(1,0)..P(1,4), đến P thứ 6 thấy (1,5) đã bị B chiếm → rẽ phải (2,4)!
    const big = buildBigRoad(entriesFrom('B B B B B B B P P P P P P'));
    const pCells = big.cells.filter((c) => c.winner === 'P').map((c) => [c.col, c.row]);
    expect(pCells).toEqual([
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 4],
    ]);
  });

  it('chỉ toàn Hoà không tạo ô Đại lộ nhưng giữ số Hoà đầu shoe và thống kê đúng', () => {
    const all = buildAllRoads(entriesFrom('T T'));
    expect(all.big.cells.length).toBe(0);
    expect(all.big.leadingTies).toBe(2);
    expect(all.stats).toEqual({ total: 2, banker: 0, player: 0, tie: 2, playerPair: 0, bankerPair: 0, natural: 0 });
    expect(all.askBanker).toEqual({ bigEye: null, small: null, cockroach: null });
  });
});
