import { type PropsWithChildren } from 'react';

import { Dialog } from '@/shared/components';

/**
 * The single dialog shell every product request renders.
 *
 * `Root` owns exactly ONE Radix `Dialog` for the whole request. A request's steps
 * (summary → details, review → outcome) are **content swaps inside it**, never sibling
 * dialogs — mounting a second `Dialog` to change step tears down the overlay, restarts
 * the enter animation and drops focus, which reads as a flash between two different
 * modals.
 *
 * So: no request modal renders its own `Dialog`.
 *
 * Every step renders exactly one `Dialog.Title`, inside a `SurfaceHeader.Root`.
 *
 * This is the `SSODialog` shell under a name that describes what it is. The old name
 * came from the host-papp `UserSession` it drove; the core owns that now, and what is
 * left is the shell for any request a product makes of the user.
 */

type RootProps = PropsWithChildren<{
  /**
   * Esc / X. Dismissing never approves; the caller decides whether it is a denial or no
   * answer at all.
   */
  onDismiss: VoidFunction;
  /** `tall` for the review layouts that scroll; `content` for a single-question prompt. */
  height?: 'content' | 'tall';
}>;

// Always open: a request renders `Root` only while it wants the dialog up, and closes it
// by unmounting. There is no `open={false}` state to model.
const Root = ({ onDismiss, height = 'tall', children }: RootProps) => {
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      onDismiss();
    }
  };

  return (
    <Dialog.Root modal open onOpenChange={handleOpenChange}>
      <Dialog.Content
        height={height}
        onOpenAutoFocus={event => event.preventDefault()}
        onInteractOutside={event => event.preventDefault()}
      >
        {children}
      </Dialog.Content>
    </Dialog.Root>
  );
};

export const ProductRequestDialog = {
  Root,
};
