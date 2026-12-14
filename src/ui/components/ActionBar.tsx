interface Props {
  myTurn: boolean;
  canPlay: boolean;
  canPass: boolean;
  noBeat: boolean;
  hasSelection: boolean;
  sortMode: 'rank' | 'combo';
  showHint: boolean;
  canUndo?: boolean;
  onPlay: () => void;
  onPass: () => void;
  onSort: () => void;
  onClear: () => void;
  onHint?: () => void;
  onUndo?: () => void;
}

const base = 'min-h-[44px] h-[9.2cqh] rounded-[1.3cqh] px-[1.4cqw] text-[2.3cqh] font-bold tracking-wide transition active:scale-95';

/** Đánh (nổi bật) · Bỏ lượt · Xếp bài · Gợi ý · Đi lại · Chọn lại */
export function ActionBar(p: Props) {
  return (
    <div className="flex items-center gap-[0.75cqw]">
      <button type="button" className={`${base} btn-secondary`} onClick={p.onSort} title="Đổi kiểu xếp bài">
        Xếp: {p.sortMode === 'rank' ? 'số' : 'bộ'}
      </button>
      <button type="button" className={`${base} btn-secondary`} onClick={p.onClear} disabled={!p.hasSelection}>
        Chọn lại
      </button>
      {p.onUndo && (
        <button type="button" className={`${base} btn-secondary`} onClick={p.onUndo} disabled={!p.canUndo} title="Đi lại lượt trước (Luyện tập)">
          ↶ Đi lại
        </button>
      )}
      {p.showHint && p.onHint && (
        <button type="button" className={`${base} btn-secondary`} onClick={p.onHint} disabled={!p.myTurn}>
          Gợi ý
        </button>
      )}
      <button
        type="button"
        className={`${base} btn-danger ${p.myTurn && p.noBeat && p.canPass ? 'btn-glow' : ''}`}
        onClick={p.onPass}
        disabled={!p.myTurn || !p.canPass}
      >
        Bỏ lượt
      </button>
      <button
        type="button"
        className={`${base} btn-primary min-w-[12cqw] font-display text-[3cqh]`}
        onClick={p.onPlay}
        disabled={!p.myTurn || !p.canPlay}
      >
        Đánh
      </button>
    </div>
  );
}
