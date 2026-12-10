import { useEffect, useState } from 'react';

interface Props {
  value: number;
  duration?: number;
  formatter?: (n: number) => string;
}

export function AnimatedNumber({ value, duration = 650, formatter }: Props) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const target = Number(value) || 0;

    function tick(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration]);

  return <>{formatter ? formatter(display) : display.toLocaleString('en-IN')}</>;
}
