import { useEffect } from 'react';
import { create } from 'zustand';
import { Icon } from './Icon';

/**
 * Thông báo ngắn cho xác nhận không quan trọng (đã nhận quà, đã sao chép mã…), tự tắt sau 4 giây.
 * Lỗi KHÔNG đi qua đây: lỗi hiện ngay cạnh chỗ gây lỗi và ở lại tới khi được xử lý.
 */
interface ToastItem {
  id: number;
  text: string;
  tone: 'ok' | 'info';
}

interface ToastStore {
  items: ToastItem[];
  push: (text: string, tone?: ToastItem['tone']) => void;
  remove: (id: number) => void;
}

let seq = 0;
export const useToast = create<ToastStore>((set) => ({
  items: [],
  push: (text, tone = 'ok') => set((s) => ({ items: [...s.items.slice(-2), { id: ++seq, text, tone }] })),
  remove: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}));

export const toast = (text: string, tone?: ToastItem['tone']) => useToast.getState().push(text, tone);

function ToastRow({ item }: { item: ToastItem }) {
  const remove = useToast((s) => s.remove);
  useEffect(() => {
    const id = setTimeout(() => remove(item.id), 4000);
    return () => clearTimeout(id);
  }, [item.id, remove]);
  return (
    <div className="toast giu-toi pointer-events-auto flex min-h-[48px] items-center gap-3 rounded-xl border border-line/15 bg-then-3 py-2 pl-4 pr-2 text-[15px] text-trung shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
      <Icon name={item.tone === 'ok' ? 'check' : 'info'} size={18} className={item.tone === 'ok' ? 'text-ngoc-sang' : 'text-tro'} />
      <span className="flex-1">{item.text}</span>
      <button type="button" onClick={() => remove(item.id)} className="btn-ghost h-10 w-10 rounded-lg text-tro" aria-label="Đóng thông báo">
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

/** Vùng hiển thị toast: một lần ở gốc ứng dụng. Trình đọc màn hình đọc nhẹ nhàng (polite). */
export function Toaster() {
  const items = useToast((s) => s.items);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[90] flex flex-col items-center gap-2 px-4 lg:bottom-6"
    >
      {items.map((t) => (
        <ToastRow key={t.id} item={t} />
      ))}
    </div>
  );
}
