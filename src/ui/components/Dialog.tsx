import type { ReactNode } from 'react';

export function Dialog({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose?: () => void; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/65 p-3" role="dialog" aria-modal="true">
      <div className={`panel max-h-[96vh] w-full ${wide ? 'max-w-2xl' : 'max-w-md'} overflow-y-auto rounded-2xl p-4 text-white scroll-thin sm:p-5`}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-amber-300">{title}</h2>
          {onClose && (
            <button type="button" onClick={onClose} className="btn-secondary h-11 w-11 rounded-full text-xl font-bold" aria-label="Đóng">
              ×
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
    <Dialog title={title}>
      <div className="mb-4 text-base text-slate-100">{message}</div>
      <div className="flex gap-2">
        <button type="button" className="btn-secondary min-h-[48px] flex-1 rounded-xl text-lg font-bold" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className={`${danger ? 'btn-danger' : 'btn-primary'} min-h-[48px] flex-1 rounded-xl text-lg font-extrabold`} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}

/** Nhóm nút chọn một (segmented). */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  cols,
}: {
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  cols?: number;
}) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={`min-h-[44px] rounded-xl px-2 text-sm font-bold sm:text-base ${value === o.value ? 'btn-primary' : 'btn-secondary'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2">
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-xs text-slate-400">{hint}</span>}
      </span>
      <input type="checkbox" className="h-6 w-6 accent-amber-400" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export const DISCLAIMER = 'Trò chơi giải trí – vàng ảo không có giá trị quy đổi.';
