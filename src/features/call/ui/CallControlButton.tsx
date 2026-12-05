import { type ReactNode } from 'react';

import { cnTw } from '@/shared/utils';

type CallControlButtonProps = {
  label: string;
  tone: 'accept' | 'decline' | 'primary' | 'secondary';
  icon: ReactNode;
  size?: 'md' | 'lg';
  active?: boolean;
  onPress: VoidFunction;
};

// Each tone carries its circle fill and the icon colour that reads on it.
const toneStyles: Record<CallControlButtonProps['tone'], string> = {
  accept: cnTw('bg-chrome-success-fill text-chrome-success-text hover:bg-chrome-success-fill-strong'),
  decline: cnTw('bg-chrome-danger-fill text-chrome-danger-text hover:bg-chrome-danger-fill-strong'),
  primary: cnTw('bg-(image:--chrome-primary) text-chrome-on-primary hover:bg-(image:--chrome-primary-hover)'),
  secondary: cnTw('bg-chrome-fill text-chrome-text hover:bg-chrome-fill-strong'),
};

const sizeStyles: Record<NonNullable<CallControlButtonProps['size']>, string> = {
  md: cnTw('size-14'),
  lg: cnTw('size-16'),
};

export const CallControlButton = ({ label, tone, icon, size = 'md', active = true, onPress }: CallControlButtonProps) => (
  <div className="flex flex-col items-center gap-2">
    <button
      type="button"
      aria-label={label}
      className={cnTw(
        'flex pressable items-center justify-center rounded-full',
        sizeStyles[size],
        toneStyles[tone],
        !active && 'opacity-50',
      )}
      onClick={onPress}
    >
      {icon}
    </button>
    <span className="text-sm font-medium text-chrome-text">{label}</span>
  </div>
);
