import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { formatGold } from '../format';
import { usePrefersReducedMotion } from './preferences';

/**
 * Nút "hút" theo con trỏ: chỉ khi dùng chuột (pointer: fine) và không bật giảm chuyển động.
 * Chỉ dịch chuyển bằng transform, tối đa vài pixel, nhả chuột thì về chỗ bằng lò xo CSS.
 */
export function Magnetic({ children, strength = 0.28, className = '' }: { children: ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = usePrefersReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduce || !window.matchMedia?.('(pointer: fine)').matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * strength;
      const dy = (e.clientY - (r.top + r.height / 2)) * strength;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.translate = `${Math.max(-10, Math.min(10, dx))}px ${Math.max(-8, Math.min(8, dy))}px`;
      });
    };
    const leave = () => {
      cancelAnimationFrame(raf);
      el.style.translate = '0 0';
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [reduce, strength]);
  return (
    <span ref={ref} className={`inline-flex transition-[translate] duration-[var(--dur-cham)] ease-[var(--ease-lo-xo)] ${className}`}>
      {children}
    </span>
  );
}

/**
 * Số dư "cuộn" lên khi tăng (thắng ván, nhận quà): chạy ~400ms từ số cũ tới số mới bằng requestAnimationFrame.
 * Giảm (đặt cược) thì đổi ngay để không gây hiểu lầm. Giảm chuyển động → luôn đổi ngay.
 */
export function useRollingNumber(value: number, duration = 400): number {
  const reduce = usePrefersReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (reduce || value <= start || typeof requestAnimationFrame === 'undefined') {
      setShown(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + (value - start) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      setShown(value);
    };
  }, [value, duration, reduce]);
  return shown;
}

/**
 * Số đếm tăng dần khi cuộn tới. Mặc định hiện số thật (không JS / giảm chuyển động vẫn đúng);
 * chỉ khi phần tử còn nằm dưới màn hình lúc vẽ thì mới đặt về 0 để đếm lên.
 */
export function CountUp({ value, gold, duration = 1100 }: { value: number; gold?: boolean; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = usePrefersReducedMotion();
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduce || typeof IntersectionObserver === 'undefined') {
      setShown(value);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight) return; // đã thấy sẵn → giữ số thật
    setShown(0);
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (t: number) => {
          const p = Math.min(1, (t - t0) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setShown(Math.round(value * eased));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, reduce, duration]);
  return (
    <span ref={ref} className="tabular">
      {gold ? formatGold(shown) : shown.toLocaleString('vi-VN')}
    </span>
  );
}

/**
 * Đầu trang tự ẩn khi cuộn xuống, hiện lại khi cuộn lên (hoặc khi về gần đầu trang).
 * Nghe sự kiện cuộn thụ động trên vùng cuộn được truyền vào.
 */
export function useHideOnScroll(scroller: RefObject<HTMLElement | null>, offset = 72): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let last = el.scrollTop;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = el.scrollTop;
        const dy = y - last;
        if (y < offset) setHidden(false);
        else if (dy > 6) setHidden(true);
        else if (dy < -6) setHidden(false);
        last = y;
      });
    };
    el.addEventListener('scroll', on, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', on);
    };
  }, [scroller, offset]);
  return hidden;
}
