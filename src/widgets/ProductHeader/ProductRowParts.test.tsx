// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { List } from '@/shared/components';

import { ProductRowParts } from './ProductRowParts';

describe('ProductRowParts', () => {
  it('shows the name and the address when they differ', () => {
    render(
      <List.Item>
        <ProductRowParts name="Wallet" description="wallet.dot" />
      </List.Item>,
    );

    expect(screen.getByText('Wallet')).toBeInTheDocument();
    expect(screen.getByText('wallet.dot')).toBeInTheDocument();
  });

  it('omits the address when it equals the name', () => {
    render(
      <List.Item>
        <ProductRowParts name="Wallet" description="Wallet" />
      </List.Item>,
    );

    expect(screen.getAllByText('Wallet')).toHaveLength(1);
  });

  it('omits an empty address', () => {
    const { container } = render(
      <List.Item>
        <ProductRowParts name="Wallet" description="" />
      </List.Item>,
    );

    expect(container.querySelector('[data-slot="list-description"]')).toBeNull();
  });

  it('draws the product icon in the icon cell', () => {
    const { container } = render(
      <List.Item>
        <ProductRowParts name="Wallet" iconSrc="x.png" />
      </List.Item>,
    );

    expect(container.querySelector('[data-slot="list-icon"]')).toContainElement(screen.getByRole('img', { name: 'Wallet' }));
  });
});
