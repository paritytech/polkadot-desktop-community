import { type PropsWithChildren, type ReactNode } from 'react';

type Props = {
  title: string;
  description: string;
  lead?: ReactNode;
};

export const StepCopy = ({ title, description, lead, children }: PropsWithChildren<Props>) => (
  <div className="flex min-w-0 flex-col gap-4">
    {lead}
    <h1 className="text-4xl font-semibold tracking-[-0.01em] text-balance wrap-break-word text-chrome-text">{title}</h1>
    <p className="text-base font-medium text-pretty text-chrome-muted">{description}</p>
    {children}
  </div>
);
