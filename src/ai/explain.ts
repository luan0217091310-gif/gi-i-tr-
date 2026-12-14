import { cardLabel } from '../engine/cards';
import { type Combo, comboName, isBomb, isTwos } from '../engine/combos';
import type { Move, PlayerId } from '../engine/types';
import type { Reason } from './types';

export type NameOf = (p: PlayerId) => string;

const defaultName: NameOf = (p) => `Người ${p + 1}`;

function list(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} và ${names[names.length - 1]}`;
}

function cn(c: Combo): string {
  return comboName(c);
}

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

/** Sinh câu giải thích tiếng Việt từ đặc trưng nước đi (chạy offline). */
export function explainReasons(reasons: Reason[], nameOf: NameOf = defaultName): string[] {
  const out: string[] = [];
  for (const r of reasons) {
    switch (r.t) {
      case 'first':
        out.push(
          r.combo.cards.length > 1
            ? `Nước đầu phải có ${cardLabel(r.required)} nên đánh kèm thành ${cn(r.combo)} để xả nhiều lá.`
            : `Nước đầu phải có ${cardLabel(r.required)}; để riêng lẻ vì không ghép bộ được tốt hơn.`,
        );
        break;
      case 'leadLast':
        out.push(`Đây là bộ cuối cùng — đánh ${cn(r.combo)} là về.`);
        break;
      case 'leadWeakest':
        out.push(`Đang dẫn vòng nên xả bộ yếu nhất trước (${cn(r.combo)}).`);
        break;
      case 'pathToWin':
        out.push(
          `Đã tính được đường về: đánh ${cn(r.combo)} (không ai đè được) để giữ quyền, còn ${r.remaining - 1} bộ sau đó.`,
        );
        break;
      case 'blockBaoLead': {
        const who = list(r.who.map(nameOf));
        out.push(
          r.forcedSingle
            ? `${who} đang báo nên buộc phải đánh rác thì đánh lá lớn nhất (${cn(r.combo)}).`
            : `${who} đang báo 1 lá — không đánh rác, chuyển sang ${cn(r.combo)} để chặn.`,
        );
        break;
      }
      case 'avoidPairLead':
        out.push(`${list(r.who.map(nameOf))} còn 2 lá nên tránh đánh đôi; đánh ${cn(r.combo)} an toàn hơn.`);
        break;
      case 'beat':
        out.push(
          r.exactGroup
            ? `Đè ${cn(r.top)} bằng ${cn(r.combo)} — bộ nhỏ nhất đủ đè và không phá cách xếp bài.`
            : `Đè ${cn(r.top)} bằng ${cn(r.combo)}, chấp nhận chỉnh lại cách xếp một chút.`,
        );
        break;
      case 'useTwo':
        out.push(
          {
            regain: `Dùng ${cn(r.combo)} để giành lại quyền dẫn vòng từ bộ lớn.`,
            endgame: `Sắp về nên dùng ${cn(r.combo)} để giành quyền rồi xả nốt.`,
            danger: `Có người sắp về nên phải dùng ${cn(r.combo)} để chặn.`,
            only: `Đánh ${cn(r.combo)} để giành vòng.`,
          }[r.why],
        );
        break;
      case 'chop':
        out.push(`Chặt! ${cn(r.combo)} đè ${cn(r.top)} — vừa giành quyền vừa được ${r.value}B.`);
        break;
      case 'blockBaoBeat':
        out.push(`${list(r.who.map(nameOf))} sắp về — phải đè ngay bằng ${cn(r.combo)} để chặn.`);
        break;
      case 'master':
        out.push(`${cn(r.combo)} là quân cái lúc này: không ai còn đè được.`);
        break;
      case 'avoidBreak':
        out.push(`Tránh phá ${cn(r.combo)}.`);
        break;
      case 'keep': {
        const items = r.items.map(cn);
        if (items.length) out.push(`Giữ ${list(items)} để giành quyền cuối ván.`);
        break;
      }
      case 'passNoBeat':
        out.push('Không có bộ nào đè được nên bỏ lượt.');
        break;
      case 'passKeep':
        out.push(
          r.best
            ? `Bỏ lượt: đè bằng ${cn(r.best)} sẽ phá bài, không đáng.`
            : 'Bỏ lượt để giữ cách xếp bài.',
        );
        break;
      case 'passKeepTwo':
        out.push(`Bỏ lượt, chưa phí ${cn(r.two)} sớm — giữ heo cho lúc cần.`);
        break;
      case 'passLeaderOut':
        out.push(`${nameOf(r.who)} đã về; nếu cả bàn bỏ lượt mình được dẫn vòng, nên nhường.`);
        break;
      case 'random':
        out.push('Đánh theo cảm tính, thích ra bài nhỏ trước.');
        break;
      case 'forgotChop':
        out.push('Quên mất là có thể chặt…');
        break;
      case 'mc':
        out.push(
          r.second
            ? `Mô phỏng ${r.samples} cách chia bài: nước này về Nhất ~${pct(r.winRate)}, hơn phương án kế (~${pct(r.second.winRate)}).`
            : `Mô phỏng ${r.samples} cách chia bài: về Nhất ~${pct(r.winRate)}.`,
        );
        break;
    }
  }
  return dedupe(out).slice(0, 3);
}

function dedupe(a: string[]): string[] {
  return [...new Set(a)];
}

export function describeMove(m: Move, combo: Combo | null): string {
  if (m.type === 'pass') return 'bỏ lượt';
  if (!combo) return 'đánh';
  return `đánh ${comboName(combo)}`;
}

/** Câu nói vui ngắn của bot. */
export function chatLine(reasons: Reason[], rng: () => number): string | undefined {
  const r = reasons[0];
  if (!r) return undefined;
  const roll = rng();
  if (r.t === 'chop') return ['Chặt nè!', 'Chặt luôn!', 'Hàng đây!'][Math.floor(roll * 3)];
  if (r.t === 'leadLast') return ['Về nha!', 'Hết bài!', 'Tới luôn!'][Math.floor(roll * 3)];
  if (roll > 0.22) return undefined;
  if (r.t === 'passNoBeat' || r.t === 'passKeep' || r.t === 'passKeepTwo') return ['Qua!', 'Thôi nhường.', 'Bỏ!'][Math.floor(roll * 13) % 3];
  if (r.t === 'blockBaoBeat') return 'Đâu dễ vậy!';
  if (r.t === 'useTwo') return 'Heo nè!';
  return undefined;
}

export function isPreciousCombo(c: Combo): boolean {
  return isTwos(c) || isBomb(c);
}
