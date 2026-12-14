import { BET_LABELS, type TableType } from '../engine/baccarat.config';
import { bCardLabel, cardPoint } from '../engine/cards';
import type { Settlement } from '../engine/payouts';
import { type Coup, bankerDraws } from '../engine/rules';

export interface CoupExplanation {
  headline: string;
  shortLine: string;
  steps: string[];
  betNotes: string[];
  highlightCell: { b2: number; x: number | null } | null;
}

const BANKER_RULE_TEXT: Record<number, string> = {
  0: '0–2 điểm luôn rút',
  1: '0–2 điểm luôn rút',
  2: '0–2 điểm luôn rút',
  3: '3 điểm rút trừ khi lá thứ 3 của Con là 8',
  4: '4 điểm chỉ rút khi lá thứ 3 của Con là 2–7',
  5: '5 điểm chỉ rút khi lá thứ 3 của Con là 4–7',
  6: '6 điểm chỉ rút khi lá thứ 3 của Con là 6 hoặc 7',
  7: '7 điểm luôn dừng',
};

/** Giải thích từng bước tại sao ván Baccarat diễn ra và trả thưởng như vậy. */
export function explainCoup(c: Coup, tableType: TableType, settlement?: Settlement): CoupExplanation {
  const pCards = c.player.slice(0, 2).map(bCardLabel).join(' + ');
  const bCards = c.banker.slice(0, 2).map(bCardLabel).join(' + ');
  const steps: string[] = [`Chia 4 lá đầu: Con ${pCards} (${c.playerInitial} điểm) · Cái ${bCards} (${c.bankerInitial} điểm).`];

  let highlightCell: { b2: number; x: number | null } | null = null;
  let shortParts: string[] = [];

  if (c.natural) {
    const who = c.playerNatural && c.bankerNatural ? 'cả Con và Cái' : c.playerNatural ? 'Con' : 'Cái';
    steps.push(`Natural! ${who} đạt ${Math.max(c.playerInitial, c.bankerInitial)} điểm từ 2 lá đầu → dừng ngay, không cửa nào rút thêm.`);
    shortParts.push(`Natural ${c.playerTotal}–${c.bankerTotal}`);
  } else {
    let x: number | null = null;
    if (c.player.length === 3) {
      x = cardPoint(c.player[2]);
      steps.push(`Cửa Con có ${c.playerInitial} điểm (≤ 5) → rút lá thứ 3 là ${bCardLabel(c.player[2])} (${x} điểm) → tổng Con = ${c.playerTotal}.`);
      shortParts.push(`Con ${c.playerInitial}→${c.playerTotal}`);
    } else {
      steps.push(`Cửa Con có ${c.playerInitial} điểm (6–7) → dừng, không rút thêm.`);
      shortParts.push(`Con đứng ${c.playerInitial}`);
    }

    if (c.bankerInitial <= 7) highlightCell = { b2: c.bankerInitial, x };
    const draws = bankerDraws(c.bankerInitial, x);

    if (x === null) {
      steps.push(
        draws
          ? `Con không rút nên Cái xét 0–5 rút / 6–7 dừng: Cái có ${c.bankerInitial} điểm → rút ${bCardLabel(c.banker[2])} → tổng Cái = ${c.bankerTotal}.`
          : `Con không rút nên Cái xét 0–5 rút / 6–7 dừng: Cái có ${c.bankerInitial} điểm → dừng.`,
      );
    } else {
      const rule = BANKER_RULE_TEXT[c.bankerInitial] ?? '';
      steps.push(
        draws
          ? `Con rút lá ${x} điểm; Cái có ${c.bankerInitial} điểm (${rule}) → rút ${bCardLabel(c.banker[2])} → tổng Cái = ${c.bankerTotal}.`
          : `Con rút lá ${x} điểm; Cái có ${c.bankerInitial} điểm (${rule}) → dừng.`,
      );
    }
    shortParts.push(draws ? `Cái ${c.bankerInitial}→${c.bankerTotal}` : `Cái đứng ${c.bankerInitial}`);
  }

  const winLine =
    c.winner === 'P'
      ? `Kết quả: Con thắng (${c.playerTotal} > ${c.bankerTotal}).`
      : c.winner === 'B'
        ? `Kết quả: Cái thắng (${c.bankerTotal} > ${c.playerTotal}).`
        : `Kết quả: Hòa (${c.playerTotal} = ${c.bankerTotal}) — cửa Con và Cái hoàn tiền.`;
  steps.push(winLine);

  const specials: string[] = [];
  if (c.playerPair) specials.push(c.playerPerfectPair ? 'Con Đôi Hoàn Hảo' : 'Con Đôi');
  if (c.bankerPair) specials.push(c.bankerPerfectPair ? 'Cái Đôi Hoàn Hảo' : 'Cái Đôi');
  if (c.winner === 'B' && c.bankerTotal === 6) specials.push(`Super 6 (${c.banker.length} lá)`);
  specials.push(c.cardsDealt === 4 ? '4 lá (Nhỏ thắng)' : `${c.cardsDealt} lá (Lớn thắng)`);
  if (specials.length) steps.push(`Sự kiện bàn: ${specials.join(' · ')}.`);

  const betNotes: string[] = [];
  if (settlement?.results.length) {
    for (const r of settlement.results) {
      const lbl = BET_LABELS[r.bet];
      if (r.outcome === 'push') {
        const why = r.bet === 'dragonPlayer' || r.bet === 'dragonBanker' ? 'hòa Natural nên hoàn tiền' : 'ván Hòa nên hoàn tiền';
        betNotes.push(`${lbl}: ${why}.`);
      } else if (r.outcome === 'win') {
        const extra =
          r.bet === 'banker' && tableType === 'noCommission' && c.bankerTotal === 6
            ? ' (Cái thắng 6 điểm bàn không hoa hồng trả 0,5:1)'
            : r.bet === 'banker' && tableType === 'commission'
              ? ' (trừ 5% hoa hồng còn 0,95:1)'
              : '';
        betNotes.push(`${lbl}: thắng theo tỉ lệ ${String(r.odds).replace('.', ',')}:1${extra}.`);
      } else {
        betNotes.push(`${lbl}: thua.`);
      }
    }
  }

  const headline =
    c.winner === 'P' ? `Con thắng ${c.playerTotal}–${c.bankerTotal}` : c.winner === 'B' ? `Cái thắng ${c.bankerTotal}–${c.playerTotal}` : `Hòa ${c.playerTotal}–${c.bankerTotal}`;

  return {
    headline: c.natural ? `${headline}, bài tự nhiên` : headline,
    shortLine: `${shortParts.join(' · ')} → ${headline}`,
    steps,
    betNotes,
    highlightCell,
  };
}
