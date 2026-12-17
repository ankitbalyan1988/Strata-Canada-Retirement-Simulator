import React, { useEffect, useRef, useState } from 'react';

export interface AnimatedNumberProps {
  /** Target numeric value to display and smoothly interpolate toward when changed */
  value: number;
  /** Formatter converting the interpolated number into the displayed string */
  format: (val: number) => string;
  /** Animation duration in milliseconds (default: 420ms) */
  duration?: number;
  /** Optional className applied to the rendered span (tabular-nums is always included) */
  className?: string;
}

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);

/**
 * Lightweight, dependency-free count-up/count-down number transition component.
 * Displays the initial value immediately on mount and smoothly interpolates
 * from the current displayed value to the new target whenever `value` changes.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = React.memo(
  ({ value, format, duration = 420, className }) => {
    const safeTarget = Number.isFinite(value) ? value : 0;
    const [displayValue, setDisplayValue] = useState<number>(safeTarget);
    const currentValueRef = useRef<number>(safeTarget);

    useEffect(() => {
      const startValue = currentValueRef.current;
      const delta = safeTarget - startValue;

      if (Math.abs(delta) < 1e-9) {
        if (currentValueRef.current !== safeTarget) {
          currentValueRef.current = safeTarget;
          setDisplayValue(safeTarget);
        }
        return;
      }

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion || duration <= 0 || typeof requestAnimationFrame === 'undefined') {
        currentValueRef.current = safeTarget;
        setDisplayValue(safeTarget);
        return;
      }

      let rafId = 0;
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = easeOutCubic(progress);
        const nextValue = progress >= 1 ? safeTarget : startValue + delta * eased;

        currentValueRef.current = nextValue;
        setDisplayValue(nextValue);

        if (progress < 1) {
          rafId = requestAnimationFrame(step);
        }
      };

      rafId = requestAnimationFrame(step);

      return () => {
        if (rafId) {
          cancelAnimationFrame(rafId);
        }
      };
    }, [safeTarget, duration]);

    const combinedClassName = className ? `tabular-nums ${className}` : 'tabular-nums';

    return <span className={combinedClassName}>{format(displayValue)}</span>;
  }
);

AnimatedNumber.displayName = 'AnimatedNumber';
