import { forfeitPenalty, toCoins } from '../engine/scoring';
import { useTienLen } from '../store/gameStore';
import { formatGold } from '../ui/format';

/** Giải thích số vàng mất khi rời bàn Tiến Lên giữa ván (tính như về Bét). Dùng ở bàn và ở thanh phiên dở trên Sảnh. */
export function ForfeitNotice() {
  const game = useTienLen((s) => s.game);
  const bet = useTienLen((s) => s.config?.bet ?? 0);
  const pen = game && game.phase === 'playing' ? forfeitPenalty(game, 0) : null;
  if (!pen) return <>Bạn đã về; các máy sẽ chơi nốt ván để tính tiền rồi bạn rời bàn.</>;
  return (
    <>
      Ván đang chơi sẽ được tính như bạn về <b>Bét</b>: mất khoảng <b className="text-son-sang">{formatGold(toCoins(pen.amount, bet))}</b> vàng.
      <ul className="mt-2 list-disc pl-5 text-[14px] text-tro">
        {pen.items.map((i) => (
          <li key={i.label}>
            {i.label}: {formatGold(toCoins(i.value, bet))}
          </li>
        ))}
      </ul>
    </>
  );
}
