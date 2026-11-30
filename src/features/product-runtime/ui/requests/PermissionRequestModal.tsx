import { type ReactNode } from 'react';

import { Dialog, SurfaceHeader } from '@/shared/components';
import { ProductRequestDialog } from '../ProductRequestDialog';
import { RequestFooter, RequestProductHeader, RequestWarningBanner } from '../productRequestParts';

type Props = {
  identifier: string;
  title: string;
  subtitle: string;
  /** A line between the subtitle and the warning — who owns a key, what context is bound. */
  note?: ReactNode;
  /** What the user gives away by allowing. Omitted for requests that grant nothing lasting. */
  warning?: string;
  denyLabel: string;
  allowLabel: string;
  dialogTestId?: string;
  allowTestId?: string;
  /** The lasting answer, offered by a request whose answer carries a lifetime. */
  allowAlways?: { label: string; testId: string; onAllow: VoidFunction };
  onAllow: VoidFunction;
  onDeny: VoidFunction;
  /** Esc / X. Defaults to `onDeny`. */
  onDismiss?: VoidFunction;
};

/**
 * The shape every "may this product do X" request shares: the product asking, a
 * question, a sentence of what it enables, the consequence, and two or three answers.
 *
 * Each request kind supplies its own copy and test ids rather than restating this
 * markup, so the five permission surfaces stay identical to each other by construction
 * and a change to the shape lands once.
 */
export const PermissionRequestModal = ({
  identifier,
  title,
  subtitle,
  note,
  warning,
  denyLabel,
  allowLabel,
  dialogTestId,
  allowTestId,
  allowAlways,
  onAllow,
  onDeny,
  onDismiss,
}: Props) => (
  <ProductRequestDialog.Root height="content" onDismiss={onDismiss ?? onDeny}>
    <div className="contents" data-testid={dialogTestId} />
    <RequestProductHeader identifier={identifier} />

    <SurfaceHeader.Root>
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Description>{subtitle}</Dialog.Description>
    </SurfaceHeader.Root>
    {note}

    {warning ? <RequestWarningBanner>{warning}</RequestWarningBanner> : null}

    <RequestFooter
      cancelLabel={denyLabel}
      secondary={allowAlways ? { label: allowLabel, testId: allowTestId, onClick: onAllow } : undefined}
      primaryLabel={allowAlways ? allowAlways.label : allowLabel}
      primaryTestId={allowAlways ? allowAlways.testId : allowTestId}
      onCancel={onDeny}
      onPrimary={allowAlways ? allowAlways.onAllow : onAllow}
    />
  </ProductRequestDialog.Root>
);
