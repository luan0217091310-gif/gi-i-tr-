import { useEffect, useState } from 'react';

/** Nhắc nhẹ xoay ngang trên điện thoại màn dọc (vẫn chơi được bình thường). */
export function PortraitHint() {
  const [portrait, setPortrait] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      setPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 768);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!portrait || dismissed) return null;

  return (
    <div className="fixed bottom-2 left-1/2 z-[75] flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-300/50 bg-black/85 px-3 py-1.5 text-xs font-semibold text-amber-100 shadow-lg">
      <span>📱 Xoay ngang để chơi tốt hơn</span>
      <button type="button" onClick={() => setDismissed(true)} className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold">
        Ẩn
      </button>
    </div>
  );
}
