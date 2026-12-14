import type { ReactNode } from 'react';

interface Props {
  title: string;
  subtitle: string;
  art: ReactNode;
  rules: string[];
  accent: 'green' | 'red';
  onPlay: () => void;
  playLabel?: string;
  disabled?: boolean;
  extra?: ReactNode;
}

/** Thẻ game lớn ở sảnh: hình minh hoạ, luật nhanh, nút Chơi. */
export function GameCard({ title, subtitle, art, rules, accent, onPlay, playLabel = 'Chơi', disabled, extra }: Props) {
  const bg =
    accent === 'green'
      ? 'bg-[radial-gradient(ellipse_at_top,#1a8a5a_0%,#0e5a3a_55%,#093a26_100%)]'
      : 'bg-[radial-gradient(ellipse_at_top,#8a1f2c_0%,#5c1220_55%,#3a0a14_100%)]';
  return (
    <section className={`relative flex flex-col overflow-hidden rounded-3xl border-2 border-amber-300/40 ${bg} p-4 shadow-2xl sm:p-5`}>
      <div className="flex items-center gap-4">
        <div className="h-24 w-28 shrink-0 sm:h-28 sm:w-32">{art}</div>
        <div>
          <h2 className="text-2xl font-extrabold text-amber-300 text-shadow sm:text-3xl">{title}</h2>
          <p className="text-sm text-emerald-50/80">{subtitle}</p>
        </div>
      </div>
      <details className="mt-3 rounded-xl bg-black/25 px-3 py-2 text-sm" open>
        <summary className="cursor-pointer select-none font-bold text-amber-100">Luật nhanh</summary>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-100/90">
          {rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </details>
      <div className="mt-auto pt-4">
        <button type="button" disabled={disabled} onClick={onPlay} className="btn-primary min-h-[52px] w-full rounded-2xl text-2xl font-extrabold">
          {playLabel}
        </button>
        {extra && <div className="mt-2 flex flex-wrap gap-2">{extra}</div>}
      </div>
    </section>
  );
}
