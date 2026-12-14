import { useEffect, useState } from 'react';
import { type ThemeChoice, useSettings } from '../../store/settingsStore';

const THEME_COLOR = { dark: '#1c1411', light: '#e9ece5' } as const;

function systemTheme(): 'dark' | 'light' {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function resolveTheme(choice: ThemeChoice): 'dark' | 'light' {
  return choice === 'system' ? systemTheme() : choice;
}

/** Gắn ở gốc ứng dụng: đồng bộ data-theme, data-motion và màu thanh trình duyệt với cài đặt. */
export function useApplyPreferences(): void {
  const theme = useSettings((s) => s.theme);
  const reducedMotion = useSettings((s) => s.reducedMotion);
  const [sys, setSys] = useState(systemTheme);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: light)');
    if (!mq) return;
    const on = () => setSys(mq.matches ? 'light' : 'dark');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    const resolved = theme === 'system' ? sys : theme;
    const root = document.documentElement;
    root.dataset.theme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[resolved]);
  }, [theme, sys]);

  useEffect(() => {
    const root = document.documentElement;
    if (reducedMotion) root.dataset.motion = 'reduce';
    else delete root.dataset.motion;
  }, [reducedMotion]);
}

/** Người dùng có muốn ít chuyển động không (hệ điều hành hoặc cài đặt trong app). */
export function usePrefersReducedMotion(): boolean {
  const app = useSettings((s) => s.reducedMotion);
  const [os, setOs] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setOs(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return app || os;
}
