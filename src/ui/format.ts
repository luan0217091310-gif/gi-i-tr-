/** 1250000 → "1.250.000" */
export function formatGold(n: number): string {
  const sign = n < 0 ? '-' : '';
  const s = Math.abs(Math.round(n)).toString();
  return sign + s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 1250000 → "1,25M"; 250000 → "250K" */
export function shortGold(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  const trim = (x: number) => (Math.round(x * 100) / 100).toString().replace('.', ',');
  if (a >= 1_000_000_000) return `${sign}${trim(a / 1_000_000_000)}B`;
  if (a >= 1_000_000) return `${sign}${trim(a / 1_000_000)}M`;
  if (a >= 1_000) return `${sign}${trim(a / 1_000)}K`;
  return `${sign}${a}`;
}

export function signedGold(n: number): string {
  return `${n > 0 ? '+' : ''}${formatGold(n)}`;
}

/** "1.234.567" → 1234567 (bỏ mọi ký tự không phải số) */
export function parseGoldInput(s: string): number {
  const digits = s.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return `${h} giờ ${m} phút`;
  if (m) return `${m} phút ${sec} giây`;
  return `${sec} giây`;
}

export function pct(x: number, digits = 0): string {
  return `${(x * 100).toFixed(digits).replace('.', ',')}%`;
}
