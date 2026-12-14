import { KEYS, loadJSON, saveJSON } from '../../store/storage';
import { ALL_BETS, type BetType, type TableType, payoutLabel } from '../engine/baccarat.config';
import { type EdgeKey, houseEdge, simulate } from '../engine/simulate';

export interface BetGuide {
  bet: BetType;
  condition: string;
  /** Lợi thế nhà cái tham chiếu (8 bộ, dạng thập phân vd 0.0106 = 1,06%). */
  refEdge: number;
  refEdgeNoCommission?: number;
  note: string;
}

export const BET_GUIDES: Record<BetType, BetGuide> = {
  banker: {
    bet: 'banker',
    condition: 'Tổng điểm cửa Cái lớn hơn cửa Con (Hòa được hoàn tiền).',
    refEdge: 0.0106,
    refEdgeNoCommission: 0.0146,
    note: 'Cửa có lợi thế nhà cái thấp nhất bàn (~1,06% ở bàn có hoa hồng). Cửa Cái thắng thường hơn một chút nhờ luật rút lá thứ 3 đi sau Con.',
  },
  player: {
    bet: 'player',
    condition: 'Tổng điểm cửa Con lớn hơn cửa Cái (Hòa được hoàn tiền).',
    refEdge: 0.0124,
    note: 'Lợi thế nhà cái thấp (~1,24%) và trả đủ 1:1 không trừ hoa hồng.',
  },
  tie: {
    bet: 'tie',
    condition: 'Tổng điểm cửa Con bằng cửa Cái.',
    refEdge: 0.1436,
    note: 'Trả 8:1 hấp dẫn nhưng xác suất xảy ra chỉ ~9,52%, khiến lợi thế nhà cái rất cao (~14,4%).',
  },
  playerPair: {
    bet: 'playerPair',
    condition: '2 lá đầu tiên của cửa Con cùng số/chữ (vd 7♥ 7♠, K♦ K♣).',
    refEdge: 0.1036,
    note: 'Không tính lá thứ 3. Xác suất ~7,47% với 8 bộ bài.',
  },
  bankerPair: {
    bet: 'bankerPair',
    condition: '2 lá đầu tiên của cửa Cái cùng số/chữ.',
    refEdge: 0.1036,
    note: 'Không tính lá thứ 3. Xác suất ~7,47% với 8 bộ bài.',
  },
  eitherPair: {
    bet: 'eitherPair',
    condition: 'Ít nhất một trong hai cửa (Con hoặc Cái) có đôi ở 2 lá đầu.',
    refEdge: 0.1371,
    note: 'Dễ trúng hơn Con Đôi / Cái Đôi nhưng tỉ lệ trả 5:1 cho lợi thế nhà cái ~13,7%.',
  },
  perfectPair: {
    bet: 'perfectPair',
    condition: '2 lá đầu của một cửa giống hệt nhau (cùng số VÀ cùng chất): 25:1; cả 2 cửa cùng lúc: 200:1.',
    refEdge: 0.086,
    note: 'Chỉ xuất hiện được vì shoe có 8 bộ bài trộn chung.',
  },
  super6: {
    bet: 'super6',
    condition: 'Cửa Cái thắng với tổng đúng 6 điểm (2 lá trả 12:1, 3 lá trả 20:1).',
    refEdge: 0.17,
    note: 'Thường đặt kèm khi chơi bàn Không hoa hồng (nơi Cái thắng 6 điểm chỉ trả 0,5:1).',
  },
  small: {
    bet: 'small',
    condition: 'Cả ván chỉ chia đúng 4 lá (không bên nào rút lá thứ 3).',
    refEdge: 0.0527,
    note: 'Xảy ra khi có Natural hoặc cả hai cửa đều 6–7 điểm.',
  },
  big: {
    bet: 'big',
    condition: 'Cả ván chia 5 hoặc 6 lá (có ít nhất một lá thứ 3 được rút).',
    refEdge: 0.0435,
    note: 'Là cửa phụ có xác suất trúng cao nhất (~62%), nên tỉ lệ trả 0,54:1.',
  },
  dragonPlayer: {
    bet: 'dragonPlayer',
    condition: 'Con thắng bằng Natural (1:1) hoặc thắng cách biệt ≥ 4 điểm (tới 30:1); hòa Natural hoàn tiền.',
    refEdge: 0.0265,
    note: 'Trong các cửa phụ, Long Bảo Con có lợi thế nhà cái thấp nhất (~2,7%).',
  },
  dragonBanker: {
    bet: 'dragonBanker',
    condition: 'Cái thắng bằng Natural (1:1) hoặc thắng cách biệt ≥ 4 điểm (tới 30:1); hòa Natural hoàn tiền.',
    refEdge: 0.0937,
    note: 'Lợi thế nhà cái cao hơn Long Bảo Con do khác biệt luật rút lá của Cái khi cách biệt điểm.',
  },
};

export interface CachedEdgeReport {
  coups: number;
  bankerProb: number;
  playerProb: number;
  tieProb: number;
  edges: Record<EdgeKey, number>;
  updatedAt: number;
}

export function loadCachedEdges(): CachedEdgeReport | null {
  const data = loadJSON<CachedEdgeReport | null>(KEYS.edgeCache, null);
  if (!data || typeof data.coups !== 'number' || !data.edges) return null;
  return data;
}

export function runAndCacheEdgeSim(coups = 100_000, seed = Date.now()): CachedEdgeReport {
  const st = simulate(coups, seed);
  const edges = Object.fromEntries(
    ([...ALL_BETS, 'bankerNoCommission'] as EdgeKey[]).map((k) => [k, houseEdge(st, k)]),
  ) as Record<EdgeKey, number>;
  const report: CachedEdgeReport = {
    coups: st.coups,
    bankerProb: st.banker,
    playerProb: st.player,
    tieProb: st.tie,
    edges,
    updatedAt: Date.now(),
  };
  saveJSON(KEYS.edgeCache, report);
  return report;
}

export function edgeFor(bet: BetType, table: TableType, cached: CachedEdgeReport | null): number {
  if (cached) {
    if (bet === 'banker' && table === 'noCommission') return cached.edges.bankerNoCommission ?? BET_GUIDES.banker.refEdgeNoCommission ?? 0.0146;
    if (typeof cached.edges[bet] === 'number') return cached.edges[bet];
  }
  if (bet === 'banker' && table === 'noCommission') return BET_GUIDES.banker.refEdgeNoCommission ?? 0.0146;
  return BET_GUIDES[bet].refEdge;
}

export function betPayoutSummary(bet: BetType, table: TableType): string {
  return payoutLabel(bet, table);
}
