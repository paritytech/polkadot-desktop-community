import { type ComponentProps, type ReactElement } from 'react';

import { cnTw } from '@/shared/utils';

type ButtonProps = Omit<ComponentProps<'button'>, 'className'> & {
  variant?: 'secondary' | 'primary' | 'danger' | 'ghost';
  size?: 'md' | 'sm';
  horizontalSize?: 'normal' | 'condensed' | 'fill';
  /**
   * A glyph that leads the label, sized by the button. Any icon inside the button, this one or a child's, narrows its
   * start padding to balance it, except at `horizontalSize="condensed"`, whose padding is already as tight as its top
   * inset.
   */
  icon?: ReactElement;
};

export const Button = ({
  variant = 'secondary',
  size = 'md',
  horizontalSize = 'normal',
  type,
  disabled,
  style,
  icon,
  children,
  ...rest
}: ButtonProps) => {
  return (
    <button
      {...rest}
      type={type ?? 'button'}
      disabled={disabled}
      className={cnTw(
        "inline-flex pressable cursor-pointer items-center justify-center gap-1 rounded-full font-medium whitespace-nowrap select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chrome-focus motion-reduce:transition-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        size === 'md' && 'h-control text-sm',
        size === 'sm' && 'h-control-sm text-xs',
        horizontalSize !== 'condensed' && size === 'md' && (variant === 'ghost' ? 'px-4 has-[svg]:ps-2' : 'px-4 has-[svg]:ps-3'),
        horizontalSize !== 'condensed' && size === 'sm' && 'px-3 has-[svg]:ps-2',
        horizontalSize === 'condensed' && size === 'md' && 'px-1.5',
        horizontalSize === 'condensed' && size === 'sm' && 'px-1',
        horizontalSize === 'fill' && 'w-full',
        !disabled && variant === 'secondary' && 'bg-chrome-fill text-chrome-text shadow-chrome-ring hover:bg-chrome-fill-strong',
        !disabled &&
          variant === 'primary' &&
          'bg-(image:--chrome-primary) font-semibold text-chrome-on-primary shadow-chrome-primary hover:bg-(image:--chrome-primary-hover)',
        !disabled &&
          variant === 'danger' &&
          'bg-chrome-danger-fill text-chrome-danger-text shadow-chrome-danger hover:bg-chrome-danger-fill-strong',
        !disabled &&
          variant === 'ghost' &&
          'bg-transparent text-chrome-text hover:bg-chrome-fill active:bg-chrome-fill-strong aria-expanded:bg-chrome-indicator aria-expanded:shadow-chrome-raised aria-pressed:bg-chrome-indicator aria-pressed:shadow-chrome-raised',
        disabled && variant === 'ghost' && 'cursor-default text-chrome-faint',
        disabled && variant !== 'ghost' && 'cursor-default bg-chrome-fill-disabled text-chrome-faint shadow-chrome-ring',
      )}
      style={{ appRegion: 'no-drag', ...style }}
      data-no-app-focus
    >
      {icon ? <span className="flex shrink-0 [&>svg]:size-4">{icon}</span> : null}
      {children}
    </button>
  );
};
