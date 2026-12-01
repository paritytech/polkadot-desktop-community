import { useEffect, useRef } from 'react';

import { PETAL_PATHS } from './constants';

const PETAL_COUNT = PETAL_PATHS.length;
const CYCLE_DURATION = 1400;
const INITIAL_OPACITY = 0.15;
const INITIAL_SCALE = 0.92;
const EASING = 0.3;

type Props = {
  size?: number;
  animated?: boolean;
};

export const Spinner = ({ size = 120, animated = true }: Props) => {
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);

  useEffect(() => {
    if (!animated) {
      // The last animation frame left its inline styles behind, so a petal would
      // otherwise freeze mid-cycle at full opacity instead of settling to grey.
      for (const el of pathRefs.current) {
        if (!el) continue;
        el.style.opacity = String(INITIAL_OPACITY);
        el.style.transform = `scale(${INITIAL_SCALE})`;
      }

      return;
    }

    let rafId: number | null = null;
    let start: number | null = null;
    const opacities = new Array<number>(PETAL_COUNT).fill(INITIAL_OPACITY);
    const scales = new Array<number>(PETAL_COUNT).fill(INITIAL_SCALE);

    const animate = (ts: number) => {
      if (start === null) start = ts;

      const progress = ((ts - start) % CYCLE_DURATION) / CYCLE_DURATION;
      for (let i = 0; i < PETAL_COUNT; i++) {
        let dist = progress - i / PETAL_COUNT;
        if (dist < 0) dist += 1;
        const brightness = Math.max(0.15, Math.pow(Math.max(0, 1 - dist * 2.5), 2));
        const targetScale = 0.92 + 0.08 * brightness;

        const nextOpacity = (opacities[i] ?? INITIAL_OPACITY) + (brightness - (opacities[i] ?? INITIAL_OPACITY)) * EASING;
        const nextScale = (scales[i] ?? INITIAL_SCALE) + (targetScale - (scales[i] ?? INITIAL_SCALE)) * EASING;
        opacities[i] = nextOpacity;
        scales[i] = nextScale;

        const el = pathRefs.current[i];
        if (el) {
          el.style.opacity = String(nextOpacity);
          el.style.transform = `scale(${nextScale})`;
        }
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [animated]);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 256 256" fill="none" aria-hidden="true">
      {PETAL_PATHS.map((d, i) => (
        <path
          key={d}
          ref={el => {
            pathRefs.current[i] = el;
          }}
          d={d}
          fill="currentColor"
          style={{
            opacity: INITIAL_OPACITY,
            transform: `scale(${INITIAL_SCALE})`,
            transformOrigin: '128px 128px',
          }}
        />
      ))}
    </svg>
  );
};
