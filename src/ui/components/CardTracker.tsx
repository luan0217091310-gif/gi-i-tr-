import { RANK_LABELS, SUIT_SYMBOLS, makeCard } from '../../engine/cards';
import { useSettings } from '../../store/settingsStore';

const SUIT_CLS_2 = ['text-slate-200', 'text-slate-200', 'text-red-400', 'text-red-400'];
const SUIT_CLS_4 = ['text-slate-200', 'text-emerald-400', 'text-sky-400', 'text-red-400'];

/** Bảng theo dõi bài 13 số × 4 chất: lá đã ra mờ đi, lá trên tay viền sáng. */
export function CardTracker({ hand, played }: { hand: readonly number[]; played: readonly number[] }) {
  const fourColor = useSettings((s) => s.fourColor);
  const handSet = new Set(hand);
  const playedSet = new Set(played);
  const suitCls = fourColor ? SUIT_CLS_4 : SUIT_CLS_2;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-300">
        <span>Đã ra: <b>{played.length}</b> · Trên tay: <b>{hand.length}</b> · Chưa thấy: <b>{52 - played.length - hand.length}</b></span>
      </div>
      <div className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-0.5 rounded-xl bg-black/35 p-1.5 text-center">
        {RANK_LABELS.map((r) => (
          <div key={r} className="pb-0.5 text-[10px] font-extrabold text-amber-300">
            {r}
          </div>
        ))}
        {[3, 2, 1, 0].map((suit) =>
          RANK_LABELS.map((r, rankIdx) => {
            const id = makeCard(rankIdx, suit);
            const inHand = handSet.has(id);
            const isPlayed = playedSet.has(id);
            return (
              <div
                key={id}
                title={`${r}${SUIT_SYMBOLS[suit]}: ${inHand ? 'Trên tay bạn' : isPlayed ? 'Đã đánh ra' : 'Chưa ra'}`}
                className={`grid aspect-square place-items-center rounded text-[11px] font-bold leading-none ${
                  inHand
                    ? 'bg-amber-400/25 ring-1 ring-amber-300'
                    : isPlayed
                      ? 'bg-black/40 opacity-25 line-through'
                      : 'bg-white/10'
                } ${suitCls[suit]}`}
              >
                {SUIT_SYMBOLS[suit]}
              </div>
            );
          }),
        )}
      </div>
      <div className="flex items-center gap-3 text-[10px] text-slate-400">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded border border-amber-300 bg-amber-400/30" /> Trên tay
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded bg-white/15" /> Chưa ra
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded bg-black/50 opacity-40" /> Đã ra
        </span>
      </div>
    </div>
  );
}
