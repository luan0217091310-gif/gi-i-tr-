import { forwardRef, useState } from 'react';
import { ConfirmDialog } from '../ui/components/Dialog';
import { formatGold } from '../ui/format';
import { Icon } from '../ui/kit/Icon';
import { ForfeitNotice } from './ForfeitNotice';
import { leaveActiveSession, resumeSession, sessionGameInProgress } from './sessionController';
import { GAME_NAMES } from './wallet.config';
import { useWallet } from './walletStore';

/**
 * Bàn tự chơi còn giữ vàng mà người chơi đang ở Sảnh (đã bấm Back, sửa đường dẫn, mở màn xem lại…).
 * Hai lối ra rõ ràng: quay lại đúng bàn đó, hoặc rời bàn và thu hồi vàng về ví.
 */
export const ActiveSessionBanner = forwardRef<HTMLDivElement, { nudge?: number }>(function ActiveSessionBanner({ nudge = 0 }, ref) {
  const session = useWallet((w) => w.session);
  const [confirm, setConfirm] = useState(false);
  if (!session) return null;
  const name = session.game === 'baccarat' ? 'Baccarat bàn học' : GAME_NAMES[session.game];

  const leave = () => {
    if (sessionGameInProgress()) setConfirm(true);
    else leaveActiveSession();
  };

  return (
    <div
      ref={ref}
      key={nudge}
      role="region"
      aria-label="Bàn đang chơi dở"
      tabIndex={-1}
      className={`mb-6 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl border border-vang/45 bg-vang/[0.09] px-5 py-4 outline-none ${nudge ? 'phien-nhac' : ''}`}
    >
      <div className="flex min-w-0 flex-1 basis-[260px] items-start gap-3">
        <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-vang/15 text-vang" aria-hidden="true">
          <Icon name="history" size={20} />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-trung">Bạn còn một bàn {name} đang chơi dở</p>
          <p className="mt-0.5 text-[14px] text-tro">
            Trên bàn đang giữ <b className="tabular text-vang">{formatGold(session.tableGold)}</b> vàng. Quay lại chơi tiếp, hoặc rời bàn để vàng về ví.
          </p>
        </div>
      </div>
      <div className="flex w-full flex-wrap gap-2 sm:w-auto">
        <button type="button" className="btn-primary min-h-[46px] flex-1 rounded-xl px-5 font-bold sm:flex-none" onClick={() => resumeSession()}>
          Quay lại bàn đang chơi
        </button>
        <button type="button" className="btn-secondary min-h-[46px] flex-1 rounded-xl px-4 font-semibold sm:flex-none" onClick={leave}>
          Rời bàn & thu hồi vàng
        </button>
      </div>
      {confirm && (
        <ConfirmDialog
          title="Rời bàn khi đang chơi?"
          danger
          confirmLabel="Rời bàn"
          cancelLabel="Để sau"
          message={<ForfeitNotice />}
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            leaveActiveSession();
          }}
        />
      )}
    </div>
  );
});
