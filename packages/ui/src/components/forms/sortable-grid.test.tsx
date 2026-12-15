import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
const LAYOUT =
  '.fruits { display: grid; grid-template-columns: 1fr 1fr; width: 24rem; } .wide { grid-column: span 2; }';

/**
 * Two columns: Apple and Banana side by side, Cherry under Apple. Each is dragged by its whole
 * line, which also holds a button of its own.
 */
function Fruits({ disabled = false }: { disabled?: boolean }) {
  const [eaten, setEaten] = useState<string[]>([]);
  const [wide, setWide] = useState(false);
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
        itemClassName={(item) => (wide && item.key === 'a' ? 'wide' : '')}
        disabled={disabled}
        renderItem={(item, grip) => (
          <p onPointerDown={grip?.band.onPointerDown} className={grip?.band.className}>
            {grip?.handle} {item.name}
            <button type="button" onClick={() => setEaten([...eaten, item.name])}>
              Eat
            </button>
          </p>
        )}
      />
      <output>{eaten.join(', ')}</output>
      <button type="button" onClick={() => setWide(true)}>
        Widen Apple
      </button>
      <button type="button" onClick={() => setItems([...items, { key: 'd', name: 'Date' }])}>
        Pick a date
      </button>
    </>
  );
}

const order = () =>
  [...document.querySelectorAll('p')].map((cell) => cell.textContent?.replace('Eat', '').trim());

const lineOf = (name: string) => {
  const line = [...document.querySelectorAll('p')].find((cell) => cell.textContent?.includes(name));
  if (!line) {
    throw new Error(`No line of ${name}`);
  }
  return line;
};

const middleOf = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { clientX: left + width / 2, clientY: top + height / 2 };
};

const pointer = (type: string, at: { clientX: number; clientY: number }) =>
  new PointerEvent(type, { ...at, bubbles: true, isPrimary: true, button: 0 });

/** Presses on what is `from`, and travels to the middle of `to` in a few steps, as a hand does. */
async function dragTo(from: Element, to: Element) {
  const start = middleOf(from);
  const end = middleOf(to);
  from.dispatchEvent(pointer('pointerdown', start));
  for (const part of [0.25, 0.5, 0.75, 1, 1]) {
    document.dispatchEvent(
      pointer('pointermove', {
        clientX: start.clientX + (end.clientX - start.clientX) * part,
        clientY: start.clientY + (end.clientY - start.clientY) * part,
      }),
    );
    // What is drawn after a step is what the next one meets.
    await new Promise((drawn) => requestAnimationFrame(drawn));
  }
}

const letGo = () => document.dispatchEvent(pointer('pointerup', { clientX: 0, clientY: 0 }));

describe('SortableGrid', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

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

  it('makes room as the cell goes, before it is dropped', async () => {
    const screen = await render(<Fruits />);

    screen.getByRole('button', { name: 'Move Apple' }).element().focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowRight}');

    // Banana already took Apple's place, which a picture of Apple hovers over.
    await expect.poll(() => order().slice(0, 3)).toEqual(['Banana', 'Apple', 'Cherry']);
    await expect.element(screen.getByText('Apple is at 2 of 3.')).toBeInTheDocument();
    await userEvent.keyboard(' ');
    await expect.poll(order).toEqual(['Banana', 'Apple', 'Cherry']);
  });

  it('drags a cell by its band with the pointer, the others gliding out of its way', async () => {
    const screen = await render(<Fruits />);
    await expect.poll(order).toEqual(['Apple', 'Banana', 'Cherry']);

    const glides = vi.spyOn(Element.prototype, 'animate');

    await dragTo(lineOf('Apple'), lineOf('Banana'));
    // Banana took Apple's place before Apple is let go, and slides to it.
    await expect.poll(() => order().slice(0, 3)).toEqual(['Banana', 'Apple', 'Cherry']);
    expect(glides.mock.contexts).toContain(lineOf('Banana').closest('[data-sortable-cell]'));

    letGo();
    await expect.poll(order).toEqual(['Banana', 'Apple', 'Cherry']);
    await expect.element(screen.getByText('Apple dropped at 2 of 3.')).toBeInTheDocument();
  });

  it('lets what changes size, what it pushes away and what comes in glide too', async () => {
    const screen = await render(<Fruits />);
    await expect.poll(order).toEqual(['Apple', 'Banana', 'Cherry']);
    const cellOf = (name: string) => lineOf(name).closest<HTMLElement>('[data-sortable-cell]');
    const top = cellOf('Banana')?.offsetTop;

    const glides = vi.spyOn(Element.prototype, 'animate');

    await screen.getByRole('button', { name: 'Widen Apple' }).click();
    // Apple takes the row: what it holds grows to it, and the others slide to the row under.
    await expect.poll(() => cellOf('Banana')?.offsetTop).not.toBe(top);
    expect(glides.mock.contexts).toEqual(
      expect.arrayContaining([
        cellOf('Apple')?.firstElementChild,
        cellOf('Banana'),
        cellOf('Cherry'),
      ]),
    );

    await screen.getByRole('button', { name: 'Pick a date' }).click();
    await expect.poll(order).toEqual(['Apple', 'Banana', 'Cherry', 'Date']);
    expect(glides.mock.contexts).toContain(cellOf('Date'));
  });

  it('leaves a button of the band its own use', async () => {
    const screen = await render(<Fruits />);
    const eat = screen.getByRole('button', { name: 'Eat' }).first();

    // Pressed and dragged, the button moves nothing.
    await dragTo(eat.element(), lineOf('Banana'));
    letGo();
    await expect.poll(order).toEqual(['Apple', 'Banana', 'Cherry']);

    await eat.click();
    await expect.poll(() => document.querySelector('output')?.textContent).toBe('Apple');
    expect(order()).toEqual(['Apple', 'Banana', 'Cherry']);
  });

  it('gives no grip while nothing may move', async () => {
    const screen = await render(<Fruits disabled />);
    await expect.poll(order).toEqual(['Apple', 'Banana', 'Cherry']);
    await expect.element(screen.getByRole('button', { name: /^Move/ })).not.toBeInTheDocument();

    await dragTo(lineOf('Apple'), lineOf('Banana'));
    letGo();
    expect(order()).toEqual(['Apple', 'Banana', 'Cherry']);
  });

  it('puts a cell back when the move is cancelled', async () => {
    const screen = await render(<Fruits />);

    screen.getByRole('button', { name: 'Move Apple' }).element().focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard('{Escape}');

    await expect.element(screen.getByText('Apple is back.')).toBeInTheDocument();
    // Once its picture has slid back.
    await expect.poll(order).toEqual(['Apple', 'Banana', 'Cherry']);
  });
});
