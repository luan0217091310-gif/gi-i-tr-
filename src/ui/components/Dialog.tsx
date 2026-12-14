import { type ReactNode, useEffect, useId, useRef } from 'react';
import { Icon } from '../kit/Icon';

/**
 * Hộp thoại: trên điện thoại trượt lên từ đáy (dễ bấm bằng ngón cái), trên máy tính nằm giữa.
 * Esc / bấm nền để đóng (nếu có onClose). Tự đưa focus vào hộp thoại.
 */
export function Dialog({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose?: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-black/70 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        className={`panel max-h-[92dvh] w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'} overflow-y-auto rounded-t-[20px] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 text-trung outline-none scroll-thin sm:rounded-[20px] sm:p-6`}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line/15 sm:hidden" aria-hidden="true" />
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={titleId} className="font-display text-[26px] font-bold leading-tight text-trung">
            {title}
          </h2>
          {onClose && (
            <button type="button" onClick={onClose} className="btn-ghost -mr-2 -mt-1 h-11 w-11 shrink-0 rounded-full" aria-label="Đóng">
              <Icon name="close" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Đồng ý',
  cancelLabel = 'Huỷ',
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog title={title} onClose={onCancel}>
      <div className="mb-6 text-[15px] leading-relaxed text-trung/90">{message}</div>
      <div className="flex gap-2">
        <button type="button" className="btn-secondary min-h-[48px] flex-1 rounded-xl text-base font-semibold" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className={`${danger ? 'btn-danger' : 'btn-primary'} min-h-[48px] flex-1 rounded-xl text-base font-bold`} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}

/** Nhóm nút chọn một: một rãnh tối, lựa chọn đang chọn nổi lên bằng nền sáng hơn + chữ vàng. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  cols,
  label,
}: {
  value: T;
  /** `short`: nhãn gọn cho màn hẹp (< 640px). */
  options: { value: T; label: string; short?: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  cols?: number;
  label?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-1 rounded-xl border border-line/[0.08] bg-then p-1"
      style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={`min-h-[42px] whitespace-nowrap rounded-lg px-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 sm:text-[15px] ${
              on ? 'bg-then-3 text-vang shadow-[inset_0_0_0_1px_rgba(216,166,72,0.45)]' : 'text-tro hover:text-trung'
            }`}
          >
            {o.short ? (
              <>
                <span className="sm:hidden">{o.short}</span>
                <span className="hidden sm:inline">{o.label}</span>
              </>
            ) : (
              o.label
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Công tắc bật/tắt dạng switch (dùng phần tử checkbox thật để hỗ trợ bàn phím & trình đọc màn hình). */
export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-2">
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold text-trung">{label}</span>
        {hint && <span className="mt-0.5 block text-[13px] leading-snug text-tro">{hint}</span>}
      </span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full bg-then-4 transition peer-checked:bg-vang peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-vang" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-trung transition peer-checked:translate-x-5 peer-checked:bg-then" />
      </span>
    </label>
  );
}

export const DISCLAIMER = 'Trò chơi giải trí – vàng ảo không có giá trị quy đổi.';
