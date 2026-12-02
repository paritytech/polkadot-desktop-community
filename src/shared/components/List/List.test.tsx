// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { List } from './List';

describe('List', () => {
  it('names a pressable row by its label and meta and holds its text', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <List.Item onClick={onClick}>
        <List.Label>Wi-Fi</List.Label>
        <List.Description>Home</List.Description>
        <List.Meta>3</List.Meta>
      </List.Item>,
    );

    const button = screen.getByRole('button', { name: 'Wi-Fi 3' });
    expect(button).toHaveAccessibleDescription('Home');
    expect(button).toContainElement(screen.getByText('Home'));

    await user.click(screen.getByText('Home'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders no button without onClick', () => {
    render(
      <List.Item>
        <List.Label>Wi-Fi</List.Label>
      </List.Item>,
    );

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps a click on the action away from onClick', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onAction = vi.fn();
    render(
      <List.Item
        action={
          <button type="button" onClick={onAction}>
            Delete
          </button>
        }
        onClick={onClick}
      >
        <List.Label>Wi-Fi</List.Label>
      </List.Item>,
    );

    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('marks the selected row as current', () => {
    render(
      <List.Item selected testId="row" onClick={vi.fn()}>
        <List.Label>Wi-Fi</List.Label>
      </List.Item>,
    );

    expect(screen.getByRole('button', { name: 'Wi-Fi' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByTestId('row')).toHaveClass('bg-chrome-fill');
  });

  it('disables the row button, fades its text and drops the hover fill', () => {
    render(
      <List.Item disabled testId="row" onClick={vi.fn()}>
        <List.Label>Wi-Fi</List.Label>
        <List.Description>Home</List.Description>
      </List.Item>,
    );

    expect(screen.getByRole('button', { name: 'Wi-Fi' })).toBeDisabled();
    const row = screen.getByTestId('row');
    expect(row).toHaveAttribute('data-disabled');
    expect(row).not.toHaveClass('hover:bg-chrome-fill');
    expect(screen.getByText('Wi-Fi')).toHaveClass('group-data-disabled/list-row:text-chrome-faint');
    expect(screen.getByText('Home')).toHaveClass('group-data-disabled/list-row:text-chrome-faint');
  });

  it('puts testId and title on the row', () => {
    render(
      <>
        <List.Item testId="row" title="Hint" onClick={vi.fn()}>
          <List.Label>Wi-Fi</List.Label>
        </List.Item>
        <List.Item testId="row-with-action" title="Hint" action={<button type="button">Delete</button>} onClick={vi.fn()}>
          <List.Label>Ethernet</List.Label>
        </List.Item>
      </>,
    );

    expect(screen.getByTestId('row')).toHaveAttribute('title', 'Hint');
    expect(screen.getByTestId('row-with-action')).toHaveAttribute('title', 'Hint');
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('places each part in its own cell whatever the order', () => {
    render(
      <List.Item>
        <List.Meta>3</List.Meta>
        <List.Label>Wi-Fi</List.Label>
        <List.Icon>
          <svg data-testid="glyph" />
        </List.Icon>
      </List.Item>,
    );

    expect(screen.getByText('3')).toHaveClass('col-start-3');
    expect(screen.getByText('Wi-Fi')).toHaveClass('col-start-2');
    expect(screen.getByTestId('glyph').parentElement).toHaveClass('col-start-1');
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('wraps a plain-text description and truncates each element line', () => {
    render(
      <List.Item>
        <List.Label>Wi-Fi</List.Label>
        <List.Description>A long translated hint</List.Description>
      </List.Item>,
    );

    const description = screen.getByText('A long translated hint');
    expect(description).not.toHaveClass('truncate');
    expect(description).toHaveClass('[&>*]:truncate');
  });

  it('draws a navigation chevron', () => {
    const { container } = render(
      <List.Item>
        <List.Label>Wi-Fi</List.Label>
        <List.Chevron />
      </List.Item>,
    );

    const icons = container.querySelectorAll('svg');
    expect(icons).toHaveLength(1);
    expect(icons[0]).toHaveClass('rtl:-scale-x-100');
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('draws hairlines between the entries of a well from the text column', () => {
    render(
      <List.Root testId="list">
        <List.Item testId="row">
          <List.Label>Wi-Fi</List.Label>
        </List.Item>
      </List.Root>,
    );

    const list = screen.getByTestId('list');
    expect(list).toHaveClass('*:not-first:before:start-(--list-text-start)');
    expect(list).toHaveClass('*:not-first:before:bg-chrome-line');
    const row = screen.getByTestId('row');
    expect(row).toHaveClass('[--list-text-start:--spacing(3)]');
    expect(row).toHaveClass('has-data-[slot=list-icon]:[--list-text-start:--spacing(16)]');
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('draws the focus ring over the whole row', () => {
    render(
      <List.Item onClick={vi.fn()}>
        <List.Label>Wi-Fi</List.Label>
      </List.Item>,
    );

    const button = screen.getByRole('button', { name: 'Wi-Fi' });
    expect(button).toHaveClass('after:inset-0');
    expect(button).toHaveClass('focus-visible:after:-outline-offset-6');
  });
});
