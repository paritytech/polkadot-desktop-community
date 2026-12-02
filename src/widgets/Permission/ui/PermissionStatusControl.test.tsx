// @vitest-environment happy-dom

import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';

import { PermissionStatusControl } from './PermissionStatusControl';

const renderControl = async (onChange = vi.fn()) => {
  render(
    <TranslationProvider>
      <PermissionStatusControl label="Camera access" value="granted" onChange={onChange} />
    </TranslationProvider>,
  );
  const group = await screen.findByRole('group', { name: 'Camera access' });
  return within(group).getAllByRole('button');
};

describe('PermissionStatusControl', () => {
  it('presses the current status', async () => {
    const buttons = await renderControl();

    expect(buttons[1]).toHaveAttribute('aria-pressed', 'true');
  });

  it('reports a picked status', async () => {
    const onChange = vi.fn();
    const buttons = await renderControl(onChange);

    fireEvent.click(buttons[2]!);

    expect(onChange).toHaveBeenCalledWith('denied');
  });
});
