import { useApp } from '../../store/appStore';
import { CardBack } from '../components/Card';
import { AppShell } from '../kit/AppShell';

/** Trang 404: đường dẫn không khớp màn nào. */
export function NotFoundScreen() {
  const go = useApp((s) => s.go);
  return (
    <AppShell>
      <div className="mx-auto flex max-w-xl flex-col items-center py-16 text-center">
        <div className="relative mb-10 h-44 w-32 -rotate-6 drop-shadow-[0_14px_24px_rgba(0,0,0,0.45)]">
          <CardBack />
        </div>
        <h1 className="font-display text-[40px] font-bold leading-[1.05] text-trung">Lá này không có trong bộ bài</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-tro">Đường dẫn bạn mở không trỏ tới trang nào. Có thể nó đã đổi tên, hoặc bị gõ thiếu một ký tự.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          <button type="button" onClick={() => go('lobby')} className="btn-primary min-h-[50px] rounded-xl px-6 font-bold">
            Về sảnh chơi
          </button>
          <button type="button" onClick={() => go('landing')} className="btn-secondary min-h-[50px] rounded-xl px-5 font-semibold">
            Trang giới thiệu
          </button>
        </div>
      </div>
    </AppShell>
  );
}
