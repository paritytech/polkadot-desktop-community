import { type FC } from 'react';

import { cnTw } from '@/shared/utils';
import { PETAL_PATHS } from '../Spinner/constants';

const LIT_ORDER = [3, 4, 5, 2, 1, 0];

type Props = {
  lit: number;
  className?: string;
};

export const PetalProgress: FC<Props> = ({ lit, className }) => (
  <svg viewBox="0 0 256 256" fill="none" aria-hidden="true" className={className}>
    {PETAL_PATHS.map((d, index) => {
      const isLit = LIT_ORDER.indexOf(index) < lit;

      return (
        <path
          key={d}
          d={d}
          fill="currentColor"
          data-lit={String(isLit)}
          style={{ transformOrigin: '128px 128px' }}
          className={cnTw(
            'transition-[opacity,scale] duration-700 ease-chrome motion-reduce:transition-none',
            isLit ? 'scale-100 opacity-100' : 'scale-92 opacity-15',
          )}
        />
      );
    })}
  </svg>
);
