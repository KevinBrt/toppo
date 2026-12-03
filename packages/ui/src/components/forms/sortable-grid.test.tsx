import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { SortableGrid } from './sortable-grid.tsx';
import type { SortableListMessages } from './sortable-list.tsx';

const MESSAGES: SortableListMessages = {
  move: (name) => `Move ${name}`,
  roleDescription: 'movable item',
  instructions: 'Press Space to pick it up.',
  picked: (name) => `Picked up ${name}.`,
  over: (name, position, count) => `${name} is at ${position} of ${count}.`,
  dropped: (name, position, count) => `${name} dropped at ${position} of ${count}.`,
  cancelled: (name) => `${name} is back.`,
};

/** The test's own layout: the stylesheet of the tests holds no utility class. */
const LAYOUT = '.fruits { display: grid; grid-template-columns: 1fr 1fr; width: 24rem; }';

/** Two columns: Apple and Banana side by side, Cherry under Apple. */
function Fruits() {
  const [items, setItems] = useState([
    { key: 'a', name: 'Apple' },
    { key: 'b', name: 'Banana' },
    { key: 'c', name: 'Cherry' },
  ]);
  return (
    <>
      <style>{LAYOUT}</style>
      <SortableGrid
        items={items}
        nameOf={({ name }) => name}
        messages={MESSAGES}
        onReorder={setItems}
        className="fruits"
        renderItem={(item, handle) => (
          <p>
            {handle} {item.name}
          </p>
        )}
      />
    </>
  );
}

const order = () => [...document.querySelectorAll('p')].map((cell) => cell.textContent?.trim());

describe('SortableGrid', () => {
  it('gives each cell a handle named after it, described as movable', async () => {
    const screen = await render(<Fruits />);

    const handle = screen.getByRole('button', { name: 'Move Banana' });
    await expect.element(handle).toHaveAttribute('aria-roledescription', 'movable item');
    await expect.element(handle).toHaveAccessibleDescription('Press Space to pick it up.');
  });

  it('moves a cell sideways with the keyboard, and says where it went', async () => {
    const screen = await render(<Fruits />);

    screen.getByRole('button', { name: 'Move Apple' }).element().focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard(' ');

    await expect.poll(order).toEqual(['Banana', 'Apple', 'Cherry']);
    await expect.element(screen.getByText('Apple dropped at 2 of 3.')).toBeInTheDocument();
  });

  it('moves a cell down a row with the keyboard', async () => {
    const screen = await render(<Fruits />);

    screen.getByRole('button', { name: 'Move Apple' }).element().focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard(' ');

    await expect.poll(order).toEqual(['Banana', 'Cherry', 'Apple']);
  });

  it('puts a cell back when the move is cancelled', async () => {
    const screen = await render(<Fruits />);

    screen.getByRole('button', { name: 'Move Apple' }).element().focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard('{Escape}');

    await expect.element(screen.getByText('Apple is back.')).toBeInTheDocument();
    expect(order()).toEqual(['Apple', 'Banana', 'Cherry']);
  });
});
