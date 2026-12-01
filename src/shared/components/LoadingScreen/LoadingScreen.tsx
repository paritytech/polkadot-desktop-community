import { LogoIcon } from '@/shared/assets';

export const LoadingScreen = () => {
  return (
    <div
      role="status"
      className="flex h-full w-full flex-col items-center justify-center gap-8 bg-bg-surface-main text-fg-primary duration-500 animate-in fade-in"
    >
      <LogoIcon className="h-16 w-auto" />
      <div aria-hidden className="relative h-0.5 w-50 overflow-hidden rounded-full bg-stroke-primary rtl:-scale-x-100">
        <span className="absolute inset-y-0 left-0 w-2/5 bg-fg-primary motion-safe:animate-loading-track motion-reduce:w-full motion-reduce:opacity-30" />
      </div>
    </div>
  );
};
