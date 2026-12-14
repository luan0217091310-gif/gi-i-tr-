import { type InputHTMLAttributes, type ReactNode, forwardRef, useId } from 'react';

/** Ô nhập có nhãn luôn hiển thị, gợi ý và lỗi đặt ngay dưới ô. */
export const TextField = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string | null; right?: ReactNode }
>(function TextField({ label, hint, error, right, className, id, ...rest }, ref) {
  const autoId = useId();
  const fid = id ?? autoId;
  const describedBy = error ? `${fid}-err` : hint ? `${fid}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={fid} className="mb-1.5 block text-sm font-semibold text-trung">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={fid}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`min-h-[48px] w-full rounded-xl border bg-then px-3.5 text-[16px] text-trung outline-none transition placeholder:text-tro/60 focus:border-vang ${
            error ? 'border-son-sang' : 'border-line/15'
          } ${right ? 'pr-20' : ''}`}
          {...rest}
        />
        {right && <div className="absolute inset-y-0 right-1.5 flex items-center">{right}</div>}
      </div>
      {error ? (
        <p id={`${fid}-err`} role="alert" className="mt-1.5 text-[13px] font-medium text-son-sang">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fid}-hint`} className="mt-1.5 text-[13px] text-tro">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
