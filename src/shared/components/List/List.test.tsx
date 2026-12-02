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

  it('disables the row button, fades its text and drops the hover fill', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <List.Item disabled testId="row" onClick={onClick}>
        <List.Label>Wi-Fi</List.Label>
        <List.Description>Home</List.Description>
      </List.Item>,
    );

    const button = screen.getByRole('button', { name: 'Wi-Fi' });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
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

describe('List.Disclosure', () => {
  const relay = () => screen.getByRole('button', { name: /Relay/ });

  it('toggles the details from the whole row', async () => {
    const user = userEvent.setup();
    render(
      <List.Disclosure details={<p>More</p>}>
        <List.Label>Relay</List.Label>
      </List.Disclosure>,
    );

    expect(relay()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('More')).toBeNull();

    await user.click(relay());

    expect(relay()).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(relay().getAttribute('aria-controls') ?? '')).toContainElement(screen.getByText('More'));

    await user.click(relay());

    expect(relay()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('More')).toBeNull();
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('turns the chevron when open', async () => {
    const user = userEvent.setup();
    render(
      <List.Disclosure details={<p>More</p>} testId="row">
        <List.Label>Relay</List.Label>
      </List.Disclosure>,
    );

    const chevron = () => screen.getByTestId('row').querySelector('svg');
    expect(chevron()).not.toHaveClass('rotate-180');

    await user.click(relay());

    expect(chevron()).toHaveClass('rotate-180');
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('starts the panel at the text column with no line above it', async () => {
    const user = userEvent.setup();
    render(
      <List.Disclosure details={<p>More</p>} testId="row">
        <List.Label>Relay</List.Label>
      </List.Disclosure>,
    );

    await user.click(relay());

    const panel = document.getElementById(relay().getAttribute('aria-controls') ?? '');
    expect(panel).toHaveClass('ps-(--list-text-start)');
    expect(panel).toHaveClass('*:px-0');
    expect(panel).toHaveClass('*:not-first:before:-end-3');
    expect(panel?.previousElementSibling).toBe(screen.getByTestId('row'));
  });

  it('keeps a nested row action click inside the panel', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <List.Disclosure
        details={
          <List.Item
            action={
              <button type="button" onClick={onAction}>
                Delete
              </button>
            }
          >
            <List.Label>Domain</List.Label>
          </List.Item>
        }
      >
        <List.Label>Relay</List.Label>
      </List.Disclosure>,
    );

    await user.click(relay());
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(relay()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Domain')).toBeInTheDocument();
  });
});

describe('List.RadioGroup', () => {
  type LanguagesProps = {
    value: string;
    onValueChange?: (value: string) => void;
  };

  const Languages = ({ value, onValueChange = vi.fn() }: LanguagesProps) => (
    <List.RadioGroup label="Language" value={value} onValueChange={onValueChange}>
      <List.RadioItem value="en">
        <List.Label>English</List.Label>
      </List.RadioItem>
      <List.RadioItem value="es">
        <List.Label>Spanish</List.Label>
        <List.Description>Español</List.Description>
      </List.RadioItem>
      <List.RadioItem value="fr">
        <List.Label>French</List.Label>
      </List.RadioItem>
    </List.RadioGroup>
  );

  const radio = (name: string) => screen.getByRole('radio', { name });

  it('names the group and its radios', () => {
    render(<Languages value="en" />);

    expect(screen.getByRole('radiogroup', { name: 'Language' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(radio('Spanish')).toHaveAccessibleDescription('Español');
  });

  it('checks the item whose value it is given', () => {
    render(<Languages value="es" />);

    expect(radio('Spanish')).toBeChecked();
    expect(radio('English')).not.toBeChecked();
    expect(radio('French')).not.toBeChecked();
  });

  it('reports a pick and leaves the choice to the owner', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Languages value="en" onValueChange={onValueChange} />);

    await user.click(radio('French'));

    expect(onValueChange).toHaveBeenCalledWith('fr');
    expect(radio('English')).toBeChecked();
    expect(radio('French')).not.toBeChecked();
  });

  it('checks nothing for a value no item has', () => {
    render(<Languages value="xx" />);

    for (const item of screen.getAllByRole('radio')) {
      expect(item).not.toBeChecked();
    }
  });

  it('shares one name across the radios', () => {
    render(<Languages value="en" />);

    const names = screen.getAllByRole('radio').map(item => item.getAttribute('name'));
    expect(names[0]).toBeTruthy();
    expect(new Set(names).size).toBe(1);
  });

  it('is one Tab stop and moves the choice with the arrow keys', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <Languages value="en" onValueChange={onValueChange} />
        <button type="button">After</button>
      </>,
    );

    await user.tab();
    expect(radio('English')).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(onValueChange).toHaveBeenCalledWith('es');

    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('throws outside a radio group', ({ onTestFinished }) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => consoleError.mockRestore());

    expect(() =>
      render(
        <List.RadioItem value="en">
          <List.Label>English</List.Label>
        </List.RadioItem>,
      ),
    ).toThrow('List.RadioItem must be rendered inside List.RadioGroup');
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('draws the focus ring on the row, not on the hidden radio', () => {
    render(<Languages value="en" />);

    const input = radio('English');
    expect(input).toHaveClass('outline-none');
    expect(input.closest('label')).toHaveClass('has-[:focus-visible]:outline-2');
  });
});
