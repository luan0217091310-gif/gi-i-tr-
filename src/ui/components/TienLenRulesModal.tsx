import { SCORING } from '../../engine/rules.config';
import { formatGold } from '../format';
import { Dialog } from './Dialog';

/** Luật nhanh Tiến Lên Miền Nam và bảng tính vàng theo mức cược B. */
export function TienLenRulesModal({ bet, onClose }: { bet: number; onClose: () => void }) {
  const f = (b: number) => `${b}B (${formatGold(b * bet)} vàng)`;
  return (
    <Dialog title="Luật Tiến Lên Miền Nam" onClose={onClose} wide>
      <div className="space-y-3 text-xs sm:text-sm text-slate-200">
        <div className="rounded-xl bg-white/5 p-3">
          <div className="mb-1 font-bold text-amber-200">1. Thứ tự & Bộ bài</div>
          <ul className="list-disc space-y-0.5 pl-4">
            <li>Số: 3 &lt; 4 &lt; … &lt; J &lt; Q &lt; K &lt; A &lt; 2 (heo). Chất: ♠ &lt; ♣ &lt; ♦ &lt; ♥.</li>
            <li>Các bộ: Rác (1 lá), Đôi (2 lá), Sám cô (3 lá), Tứ quý (4 lá), Sảnh (≥ 3 lá liên tiếp, không chứa 2), Đôi thông (≥ 3 đôi liên tiếp, không chứa 2).</li>
            <li>Đè thường: cùng loại, cùng số lá, lá cao nhất lớn hơn.</li>
          </ul>
        </div>
        <div className="rounded-xl bg-white/5 p-3">
          <div className="mb-1 font-bold text-amber-200">2. Chặt & Hàng</div>
          <ul className="list-disc space-y-0.5 pl-4">
            <li><b>3 đôi thông</b>: chặt 1 heo lẻ hoặc 3 đôi thông nhỏ hơn.</li>
            <li><b>Tứ quý</b>: chặt 1 heo, đôi heo, 3 đôi thông, tứ quý nhỏ hơn.</li>
            <li><b>≥ 4 đôi thông</b>: chặt 1 heo, đôi heo, 3 đôi thông, tứ quý, và đôi thông cùng độ dài nhỏ hơn.</li>
            <li><b>Chặt chồng</b>: người bị chặt sau cùng chịu toàn bộ tiền phạt cộng dồn.</li>
            <li>Sám cô heo (ba lá 2) không có hàng nào chặt được.</li>
          </ul>
        </div>
        <div className="rounded-xl bg-white/5 p-3">
          <div className="mb-1 font-bold text-amber-200">3. Bảng tính vàng (mức cược B = {formatGold(bet)})</div>
          <ul className="list-disc space-y-0.5 pl-4">
            <li>Xếp hạng (4 người): Nhất +2B · Nhì +1B · Ba −1B · Bét −2B. Đếm lá: 0,1B/lá (Cóng 0,2B/lá).</li>
            <li>Heo đen: {f(SCORING.chop.blackTwo)} · Heo đỏ: {f(SCORING.chop.redTwo)} · 3 đôi thông: {f(SCORING.chop.pairSeq3)} · Tứ quý: {f(SCORING.chop.quad)} · ≥4 đôi thông: {f(SCORING.chop.pairSeq4)}.</li>
            <li>Cóng (Xếp hạng): +2B · Tới trắng: mỗi người còn lại trả +2B.</li>
          </ul>
        </div>
      </div>
    </Dialog>
  );
}
