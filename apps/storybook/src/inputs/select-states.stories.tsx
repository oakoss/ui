import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { setInteractionModality } from 'react-aria-components';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { nextFrame, wait } from '#/helpers/announcer';
import { computedColor, tokenColor } from '#/helpers/color';
import { atViewportSize } from '#/helpers/viewport';

import preview from '../../.storybook/preview';

const SingleSelect = Select<object>;

const MultipleSelect = Select<object, 'multiple'>;

const fruits = (
  <>
    <SelectItem id="apple">Apple</SelectItem>
    <SelectItem id="banana">Banana</SelectItem>
    <SelectItem id="pear">Pear</SelectItem>
  </>
);

const meta = preview.meta({
  args: { children: fruits, label: 'Fruit' },
  component: SingleSelect,
  title: 'Inputs/Select/States',
});

function trigger(canvas: { getByRole: typeof screen.getByRole }) {
  return canvas.getByRole('button', { name: /Fruit/u });
}

// The trigger matches Input's heights.
export const Sizes = meta.story({
  play: async ({ canvas }) => {
    const heights = ['Small', 'Medium', 'Large'].map(
      (name) =>
        canvas
          .getByRole('button', { name: new RegExp(name, 'u') })
          .getBoundingClientRect().height,
    );
    await expect(heights).toEqual([32, 36, 40]);
  },
  render: () => (
    <div className="flex flex-col gap-4">
      <SingleSelect label="Small" size="sm">
        {fruits}
      </SingleSelect>
      <SingleSelect label="Medium">{fruits}</SingleSelect>
      <SingleSelect label="Large" size="lg">
        {fruits}
      </SingleSelect>
    </div>
  ),
});

// A button shows the focus outline on keyboard focus only.
export const FocusRing = meta.story({
  play: async ({ canvas }) => {
    const button = trigger(canvas);
    setInteractionModality('pointer');
    button.focus();
    // Styles recompute on the next frame.
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        resolve(undefined);
      });
    });
    await expect(getComputedStyle(button).outlineStyle).not.toBe('solid');
    button.blur();
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(getComputedStyle(button).outlineStyle).toBe('solid');
  },
});

// A disabled option fades, and takes the system's disabled color in forced
// colors.
export const DisabledItem = meta.story({
  args: { defaultOpen: true, disabledKeys: ['banana'] },
  play: async () => {
    const list = await screen.findByRole('listbox');
    const banana = within(list).getByRole('option', { name: 'Banana' });
    await expect(banana).toHaveAttribute('aria-disabled', 'true');
    await expect(getComputedStyle(banana).opacity).toBe('0.5');
  },
});

export const DisabledItemForcedColors = meta.story({
  args: { defaultOpen: true, disabledKeys: ['banana'] },
  play: async () => {
    const list = await screen.findByRole('listbox');
    const banana = within(list).getByRole('option', { name: 'Banana' });
    await expect(getComputedStyle(banana).color).toBe(
      computedColor('GrayText'),
    );
  },
  tags: ['forced-colors'],
});

// The focused option takes the accent fill, and its description follows the
// option's text color.
export const FocusedOption = meta.story({
  args: {
    children: (
      <>
        <SelectItem description="Crisp" id="apple">
          Apple
        </SelectItem>
        <SelectItem id="pear">Pear</SelectItem>
      </>
    ),
  },
  play: async ({ canvas }) => {
    trigger(canvas).focus();
    await userEvent.keyboard('{ArrowDown}');
    const list = await screen.findByRole('listbox');
    const apple = within(list).getByRole('option', { name: 'Apple' });
    await waitFor(() => expect(apple).toHaveAttribute('data-focused', 'true'));
    for (const animation of apple.getAnimations()) animation.finish();
    await expect(getComputedStyle(apple).backgroundColor).toBe(
      tokenColor('--color-accent'),
    );
    await expect(getComputedStyle(within(apple).getByText('Crisp')).color).toBe(
      getComputedStyle(apple).color,
    );
  },
});

// The trigger keeps its height, with a 44px hit area around it.
export const HitArea = meta.story({
  play: async ({ canvas }) => {
    const button = trigger(canvas);
    await expect(button.getBoundingClientRect().height).toBe(36);
    await expect(getComputedStyle(button, '::after').minHeight).toBe('44px');
  },
});

// A list taller than the space scrolls inside the popover.
export const LongList = meta.story({
  args: {
    children: Array.from({ length: 60 }, (_, index) => (
      <SelectItem id={`item-${index}`} key={index}>
        {`Item ${index + 1}`}
      </SelectItem>
    )),
    defaultOpen: true,
  },
  play: async () => {
    const list = await screen.findByRole('listbox');
    await expect(getComputedStyle(list).overflowY).toBe('auto');
    await expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
  },
});

// Placing the list again, as a resize does, keeps it scrolled to its end.
export const ResizedLongList = meta.story({
  ...LongList.input,
  play: async () => {
    const list = await screen.findByRole('listbox');
    // A popup still opening is placed again, and it knows of a scroll only once
    // the event arrives, by the next frame.
    await waitFor(async () => {
      await expect(document.getAnimations()).toHaveLength(0);
      list.scrollTop = list.scrollHeight;
      await nextFrame();
      await nextFrame();
      const end = list.scrollHeight - list.clientHeight;
      await expect(Math.abs(list.scrollTop - end)).toBeLessThan(2);
    });
    const { scrollTop } = list;
    dispatchEvent(new Event('resize'));
    await wait(100);
    await expect(scrollTop).toBeGreaterThan(0);
    await expect(list.scrollTop).toBe(scrollTop);
    // Around a focused option, React Aria's own restore stands.
    await userEvent.keyboard('{End}{ArrowUp}{ArrowUp}{ArrowUp}');
    list.scrollTop -= 40;
    await wait(100);
    const focusedAt = list.scrollTop;
    const { innerHeight, innerWidth } = globalThis;
    for (const height of [innerHeight + 100, innerHeight - 100]) {
      await atViewportSize(innerWidth, height, async () => {
        await wait(100);
      });
      await wait(100);
    }
    await expect(Math.abs(list.scrollTop - focusedAt)).toBeLessThan(2);
  },
});

export const Placeholder = meta.story({
  args: { placeholder: 'Pick a fruit' },
  play: async ({ canvas }) => {
    const value = canvas.getByText('Pick a fruit');
    await expect(value).toHaveAttribute('data-placeholder', 'true');
    await expect(getComputedStyle(value).color).toBe(
      tokenColor('--color-muted-foreground'),
    );
  },
});

export const Disabled = meta.story({
  args: { isDisabled: true },
  play: async ({ canvas }) => {
    await expect(trigger(canvas)).toBeDisabled();
    await expect(getComputedStyle(trigger(canvas)).opacity).toBe('0.5');
  },
});

// The chevron sits at the trigger's end, on the left right to left.
export const RightToLeft = meta.story({
  args: { label: 'فاكهة' },
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: /فاكهة/u });
    const chevron = button.querySelector('svg');
    if (!chevron) throw new Error('No chevron');
    await expect(chevron.getBoundingClientRect().left).toBeLessThan(
      button.getBoundingClientRect().left + 24,
    );
  },
});

async function listRight() {
  const list = await screen.findByRole('listbox');
  const popover = list.closest<HTMLElement>('[data-slot=select-content]');
  if (!popover) throw new Error('No popover');
  for (const animation of popover.getAnimations()) animation.finish();
  return popover.getBoundingClientRect().right;
}

// A full-width trigger's list stays inside React Aria's 12px viewport padding
// rather than widening the page.
export const FullWidthList = meta.story({
  args: { defaultOpen: true },
  play: async ({ canvas }) => {
    const viewport = document.documentElement.clientWidth;
    await expect(trigger(canvas).getBoundingClientRect().width).toBe(viewport);
    await expect(await listRight()).toBeLessThanOrEqual(viewport - 12);
  },
});

// A long option widens the list up to the same padding, then wraps.
export const LongOptionList = meta.story({
  args: {
    children: (
      <SelectItem id="long">
        {'A long option that keeps going well past the trigger. '.repeat(8)}
      </SelectItem>
    ),
    className: 'w-48',
    defaultOpen: true,
  },
  play: async () => {
    await expect(await listRight()).toBeLessThanOrEqual(
      document.documentElement.clientWidth - 12,
    );
  },
});

// Several picks show as a list in the user's language, and the list stays
// open between picks.
export const Multiple = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(trigger(canvas));
    const list = await screen.findByRole('listbox');
    await expect(list).toHaveAttribute('aria-multiselectable', 'true');
    await userEvent.click(within(list).getByRole('option', { name: 'Apple' }));
    await userEvent.click(within(list).getByRole('option', { name: 'Pear' }));
    await expect(list).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    await expect(trigger(canvas)).toHaveTextContent('Apple and Pear');
    await waitFor(() => expect(trigger(canvas)).toHaveFocus());
  },
  render: () => (
    <MultipleSelect label="Fruit" selectionMode="multiple">
      {fruits}
    </MultipleSelect>
  ),
});

// The open list checks each pick, and the trigger lists them.
export const MultipleSelected = meta.story({
  parameters: { docsFrame: true },
  play: async ({ canvas }) => {
    const list = await screen.findByRole('listbox');
    await expect(list).toHaveAttribute('aria-multiselectable', 'true');
    for (const name of ['Apple', 'Pear']) {
      const option = within(list).getByRole('option', { name });
      await expect(option).toHaveAttribute('aria-selected', 'true');
      await expect(
        option.querySelector('[data-slot=select-item-indicator]'),
      ).not.toBeNull();
    }
    await expect(
      within(list).getByRole('option', { name: 'Banana' }),
    ).toHaveAttribute('aria-selected', 'false');
    const button = trigger(canvas);
    await expect(button).toHaveTextContent('Apple and Pear');
    // On one line, inside the button.
    const value = button.querySelector('[data-slot=select-value]');
    await expect(value?.scrollHeight).toBeLessThan(button.clientHeight);
  },
  render: () => (
    <MultipleSelect
      defaultOpen
      defaultValue={['apple', 'pear']}
      label="Fruit"
      selectionMode="multiple"
    >
      {fruits}
    </MultipleSelect>
  ),
});

// The focused option takes the system's selection colors in forced colors.
export const ForcedColors = meta.story({
  play: async ({ canvas }) => {
    trigger(canvas).focus();
    await userEvent.keyboard('{ArrowDown}');
    const list = await screen.findByRole('listbox');
    const focused = await waitFor(() => {
      const option = within(list)
        .getAllByRole('option')
        .find((element) => Object.hasOwn(element.dataset, 'focused'));
      if (!option) throw new Error('No focused option');
      return option;
    });
    await expect(getComputedStyle(focused).backgroundColor).toBe(
      computedColor('Highlight'),
    );
  },
  tags: ['forced-colors'],
});
