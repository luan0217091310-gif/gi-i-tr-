import type { RoadEntry } from '../tableLogic';

export type DerivedColor = 'R' | 'B'; // R = Đỏ (Đ), B = Xanh (X)

export interface BeadCell {
  col: number;
  row: number;
  entry: RoadEntry;
  index: number;
}

export interface BigRoadCell {
  col: number;
  row: number;
  winner: 'P' | 'B';
  ties: number;
  playerPair: boolean;
  bankerPair: boolean;
  natural: boolean;
  logicalCol: number;
  logicalRow: number;
  index: number;
}

export interface BigRoadResult {
  cells: BigRoadCell[];
  colLengths: number[];
  colWinners: ('P' | 'B')[];
  cols: number;
  leadingTies: number;
}

export interface DerivedCell {
  col: number;
  row: number;
  color: DerivedColor;
  logicalCol: number;
  logicalRow: number;
}

export interface DerivedRoadResult {
  sequence: DerivedColor[];
  cells: DerivedCell[];
  cols: number;
}

export interface AskPrediction {
  bigEye: DerivedColor | null;
  small: DerivedColor | null;
  cockroach: DerivedColor | null;
}

export interface ShoeRoadStats {
  total: number;
  banker: number;
  player: number;
  tie: number;
  playerPair: number;
  bankerPair: number;
  natural: number;
}

export interface AllRoads {
  bead: BeadCell[];
  beadCols: number;
  big: BigRoadResult;
  bigEye: DerivedRoadResult;
  small: DerivedRoadResult;
  cockroach: DerivedRoadResult;
  askBanker: AskPrediction;
  askPlayer: AskPrediction;
  stats: ShoeRoadStats;
}

const keyOf = (c: number, r: number) => `${c},${r}`;

/**
 * Bảng hạt (Châu Bàn Tử): điền từ trên xuống dưới (6 hàng), hết cột sang phải.
 */
export function buildBeadPlate(results: readonly RoadEntry[], rows = 6): BeadCell[] {
  return results.map((entry, index) => ({
    col: Math.floor(index / rows),
    row: index % rows,
    entry,
    index,
  }));
}

/**
 * Đại lộ (Big Road):
 * - Cái/Con đổi bên → sang cột logic mới (hàng 0).
 * - Trùng bên → đi xuống; chạm đáy (hàng 5) hoặc ô dưới đã có quân → rẽ phải (đuôi rồng).
 * - Hòa gắn dấu lên quân vừa đặt; hòa đầu shoe gắn lên quân Cái/Con đầu tiên.
 */
export function buildBigRoad(results: readonly RoadEntry[], maxRows = 6): BigRoadResult {
  const cells: BigRoadCell[] = [];
  const occupied = new Set<string>();
  const colLengths: number[] = [];
  const colWinners: ('P' | 'B')[] = [];

  let leadingTies = 0;
  let logicalCol = -1;
  let logicalRow = 0;
  let streakStartCol = -1;
  let curCol = 0;
  let curRow = 0;
  let maxCol = 0;

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.winner === 'T') {
      if (cells.length === 0) leadingTies++;
      else cells[cells.length - 1].ties++;
      continue;
    }

    const w = r.winner;
    const sameSide = logicalCol >= 0 && colWinners[logicalCol] === w;
    if (!sameSide) {
      logicalCol++;
      logicalRow = 0;
      colWinners.push(w);
      colLengths.push(0);
      let start = streakStartCol + 1;
      while (occupied.has(keyOf(start, 0))) start++;
      streakStartCol = start;
      curCol = start;
      curRow = 0;
    } else {
      logicalRow++;
      if (curRow + 1 < maxRows && !occupied.has(keyOf(curCol, curRow + 1))) {
        curRow++;
      } else {
        curCol++;
        while (occupied.has(keyOf(curCol, curRow))) curCol++;
      }
    }

    const ties = cells.length === 0 ? leadingTies : 0;
    const cell: BigRoadCell = {
      col: curCol,
      row: curRow,
      winner: w,
      ties,
      playerPair: r.playerPair,
      bankerPair: r.bankerPair,
      natural: r.natural,
      logicalCol,
      logicalRow,
      index: i,
    };
    cells.push(cell);
    occupied.add(keyOf(curCol, curRow));
    colLengths[logicalCol]++;
    if (curCol + 1 > maxCol) maxCol = curCol + 1;
  }

  return {
    cells,
    colLengths,
    colWinners,
    cols: maxCol,
    leadingTies: cells.length === 0 ? leadingTies : 0,
  };
}

/**
 * Tính chuỗi Đỏ (R) / Xanh (B) cho 3 bảng cầu phụ theo độ lùi k:
 * - k = 1: Đại nhãn tử (Big Eye Boy)
 * - k = 2: Tiểu lộ (Small Road)
 * - k = 3: Gián lộ (Cockroach Road)
 */
export function buildDerivedSequence(colLengths: readonly number[], k: 1 | 2 | 3): DerivedColor[] {
  const out: DerivedColor[] = [];
  for (let c = k; c < colLengths.length; c++) {
    const len = colLengths[c];
    const startRow = c === k ? 1 : 0;
    for (let i = startRow; i < len; i++) {
      if (i === 0) {
        out.push(colLengths[c - 1] === colLengths[c - 1 - k] ? 'R' : 'B');
      } else {
        const ref = colLengths[c - k];
        // Có quân ở hàng i, hoặc cả hàng i và i-1 đều trống → Đỏ; vừa tụt quá đáy 1 ô → Xanh
        out.push(ref >= i + 1 || ref <= i - 1 ? 'R' : 'B');
      }
    }
  }
  return out;
}

/** Xếp chuỗi cầu phụ lên lưới 6 hàng (hỗ trợ đuôi rồng). */
export function layoutDerivedRoad(sequence: readonly DerivedColor[], maxRows = 6): DerivedRoadResult {
  const cells: DerivedCell[] = [];
  const occupied = new Set<string>();
  let logicalCol = -1;
  let logicalRow = 0;
  let lastColor: DerivedColor | null = null;
  let streakStartCol = -1;
  let curCol = 0;
  let curRow = 0;
  let maxCol = 0;

  for (const color of sequence) {
    if (color !== lastColor) {
      logicalCol++;
      logicalRow = 0;
      lastColor = color;
      let start = streakStartCol + 1;
      while (occupied.has(keyOf(start, 0))) start++;
      streakStartCol = start;
      curCol = start;
      curRow = 0;
    } else {
      logicalRow++;
      if (curRow + 1 < maxRows && !occupied.has(keyOf(curCol, curRow + 1))) {
        curRow++;
      } else {
        curCol++;
        while (occupied.has(keyOf(curCol, curRow))) curCol++;
      }
    }
    cells.push({ col: curCol, row: curRow, color, logicalCol, logicalRow });
    occupied.add(keyOf(curCol, curRow));
    if (curCol + 1 > maxCol) maxCol = curCol + 1;
  }

  return { sequence: [...sequence], cells, cols: maxCol };
}

export function buildDerivedRoad(colLengths: readonly number[], k: 1 | 2 | 3, maxRows = 6): DerivedRoadResult {
  return layoutDerivedRoad(buildDerivedSequence(colLengths, k), maxRows);
}

/**
 * Hỏi Cái / Hỏi Con: giả định ván kế tiếp ra `nextWinner` thì 3 bảng cầu phụ thêm màu gì.
 */
export function askNext(results: readonly RoadEntry[], nextWinner: 'B' | 'P'): AskPrediction {
  const base = buildBigRoad(results);
  const nextEntry: RoadEntry = {
    winner: nextWinner,
    playerTotal: 0,
    bankerTotal: 0,
    playerPair: false,
    bankerPair: false,
    natural: false,
  };
  const hyp = buildBigRoad([...results, nextEntry]);

  const pick = (k: 1 | 2 | 3): DerivedColor | null => {
    const before = buildDerivedSequence(base.colLengths, k);
    const after = buildDerivedSequence(hyp.colLengths, k);
    return after.length > before.length ? after[after.length - 1] : null;
  };

  return { bigEye: pick(1), small: pick(2), cockroach: pick(3) };
}

export function computeShoeStats(results: readonly RoadEntry[]): ShoeRoadStats {
  const s: ShoeRoadStats = { total: results.length, banker: 0, player: 0, tie: 0, playerPair: 0, bankerPair: 0, natural: 0 };
  for (const r of results) {
    if (r.winner === 'B') s.banker++;
    else if (r.winner === 'P') s.player++;
    else s.tie++;
    if (r.playerPair) s.playerPair++;
    if (r.bankerPair) s.bankerPair++;
    if (r.natural) s.natural++;
  }
  return s;
}

export function buildAllRoads(results: readonly RoadEntry[]): AllRoads {
  const bead = buildBeadPlate(results);
  const big = buildBigRoad(results);
  return {
    bead,
    beadCols: bead.length ? bead[bead.length - 1].col + 1 : 0,
    big,
    bigEye: buildDerivedRoad(big.colLengths, 1),
    small: buildDerivedRoad(big.colLengths, 2),
    cockroach: buildDerivedRoad(big.colLengths, 3),
    askBanker: askNext(results, 'B'),
    askPlayer: askNext(results, 'P'),
    stats: computeShoeStats(results),
  };
}
