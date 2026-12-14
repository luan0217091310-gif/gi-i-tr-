import { type Card, type Combo, parseCards, parseCombo } from '../src/engine';

/** "3S 4C 5D" → các lá */
export function C(s: string): Card[] {
  return parseCards(s.trim().split(/\s+/));
}

/** "4S 4C 5D 5H 6S 6C" → Combo (ném lỗi nếu không hợp lệ) */
export function K(s: string): Combo {
  const c = parseCombo(C(s));
  if (!c) throw new Error(`Bộ không hợp lệ: ${s}`);
  return c;
}
