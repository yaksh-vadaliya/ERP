import { useEffect, useState } from 'react';

/** Eases a number up to its value. Shows it at once if the user prefers reduced motion. */
export function useCountUp(target: number, duration = 900): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      // The first frame's timestamp can be slightly before `start`.
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      setValue(t === 1 ? target : target * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}
