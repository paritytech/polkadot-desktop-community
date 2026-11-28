// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { type ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';

import { Dialog } from '@/shared/components';
import { TranslationProvider } from '@/shared/translation';

import { ProductDialogHeader } from './ProductDialogHeader';

const renderHeader = (props: ComponentProps<typeof ProductDialogHeader>) => {
  render(
    <TranslationProvider locale="en">
      <Dialog.Root open>
        <Dialog.Content>
          <ProductDialogHeader {...props} />
        </Dialog.Content>
      </Dialog.Root>
    </TranslationProvider>,
  );
};

describe('ProductDialogHeader', () => {
  it('names the dialog by the product name', async () => {
    renderHeader({ name: 'Wallet', description: 'wallet.dot' });

    expect(await screen.findByRole('dialog', { name: 'Wallet' })).toBeInTheDocument();
    expect(screen.getByText('wallet.dot')).toBeInTheDocument();
  });

  it('omits the description when it equals the name', async () => {
    renderHeader({ name: 'Wallet', description: 'Wallet' });

    await screen.findByRole('dialog');

    expect(screen.getAllByText('Wallet')).toHaveLength(1);
  });

  it('omits the description when it is empty', async () => {
    renderHeader({ name: 'Wallet', description: '' });

    const dialog = await screen.findByRole('dialog');

    expect(dialog).not.toHaveAttribute('aria-describedby');
  });

  it('resolves the name and domain from the product', async () => {
    renderHeader({
      product: {
        displayName: 'Wallet App',
        baseName: 'wallet.dot',
        description: '',
        icon: { cid: 'cid', format: 'png' },
        executables: {},
      },
    });

    expect(await screen.findByRole('dialog', { name: 'Wallet App' })).toBeInTheDocument();
    expect(screen.getByText('wallet.dot')).toBeInTheDocument();
  });
});
