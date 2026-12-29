import * as Icon from '@oakoss/ui/components/icons';
import { Button, buttonStyles } from '@oakoss/ui/components/ui/inputs/button';
import { Link } from 'react-aria-components';
import { expect, userEvent } from 'storybook/test';

import { tokenColor } from '#/helpers/color';
import { phoneViewport } from '#/helpers/viewport';

import preview from '../../.storybook/preview';

const meta = preview.meta({
  args: { children: 'Button' },
  component: Button,
  title: 'Inputs/Button',
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Button' });
    await expect(button).toHaveAttribute('data-slot', 'button');
    await expect(button).toHaveAttribute('data-variant', 'solid');
    await expect(button).toHaveAttribute('data-intent', 'primary');
    await expect(button).toHaveAttribute('data-size', 'md');
  },
});

export const Small = meta.story({ args: { size: 'sm' } });
export const Large = meta.story({ args: { size: 'lg' } });

export const WithIcons = meta.story({
  args: {
    children: (
      <>
        <Icon.Plus data-icon="inline-start" />
        Add item
      </>
    ),
  },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Add item' });
    // The start icon tightens the start padding.
    await expect(getComputedStyle(button).paddingInlineStart).toBe('8px');
    await expectLabelGap(button, '8px');
  },
});

// Sizes set their own gap, which the label must follow.
export const WithIconsSmall = meta.story({
  ...WithIcons.input,
  args: { ...WithIcons.input.args, size: 'sm' },
  play: async ({ canvas }) => {
    await expectLabelGap(
      canvas.getByRole('button', { name: 'Add item' }),
      '6px',
    );
  },
});

// Children sit in a label span, which must lay them out with the button's gap.
async function expectLabelGap(button: HTMLElement, gap: string) {
  const label = button.querySelector('[data-icon]')?.parentElement ?? null;
  await expect(label).toBeInstanceOf(HTMLElement);
  await expect(label).not.toBe(button);
  const style = getComputedStyle(label ?? button);
  // A flex item's display is blockified: inline-flex computes as flex.
  await expect(style.display).toBe('flex');
  await expect(style.columnGap).toBe(gap);
}

// The start icon's padding is logical, so in RTL it tightens the right side.
export const WithIconsRightToLeft = meta.story({
  ...WithIcons.input,
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    const style = getComputedStyle(
      canvas.getByRole('button', { name: 'Add item' }),
    );
    await expect(style.direction).toBe('rtl');
    await expect(style.paddingRight).toBe('8px');
  },
});

export const IconOnly = meta.story({
  args: { 'aria-label': 'Close', children: <Icon.X />, size: 'icon' },
  play: async ({ canvas }) => {
    const { height, width } = canvas
      .getByRole('button', { name: 'Close' })
      .getBoundingClientRect();
    await expect(width).toBe(height);
  },
});

export const LinkStyledAsButton = meta.story({
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'Docs' });
    await expect(link).toHaveClass('px-8');
    await expect(link).not.toHaveClass('px-control-x');
  },
  render: () => (
    <Link
      className={buttonStyles({ className: 'px-8', variant: 'outline' })}
      href="#"
    >
      Docs
    </Link>
  ),
});

const longLabel =
  'Änderungen speichern und später mit dem nächsten Schritt fortfahren';

// With the documented classes, a label longer than a phone is wide wraps inside
// the button, at 200% text too (WCAG 1.4.4 and 1.4.10): alone, in a row that
// wraps, and in a grid, which would otherwise grow to fit it.
export const LongLabel = meta.story({
  args: { children: longLabel, className: 'max-w-full whitespace-normal' },
  globals: phoneViewport,
  play: async ({ canvas }) => {
    const root = document.documentElement;
    const buttons = canvas.getAllByRole('button', { name: longLabel });
    try {
      for (const size of ['', '200%']) {
        root.style.fontSize = size;
        await expect(root.scrollWidth).toBe(root.clientWidth);
        for (const button of buttons) {
          const { height, width } = button.getBoundingClientRect();
          await expect(button.scrollWidth).toBeLessThanOrEqual(width);
          await expect(button.scrollHeight).toBeLessThanOrEqual(height);
        }
      }
    } finally {
      root.style.fontSize = '';
    }
  },
  render: (args) => (
    <div className="p-4">
      <Button {...args} />
      <div className="grid">
        <div className="flex flex-wrap gap-2">
          <Button {...args} />
          <Button>OK</Button>
        </div>
      </div>
    </div>
  ),
});

// A label keeps one line by default, whatever holds the button: a squeezed row
// of actions, a table cell or a taller neighbor.
export const ShortLabels = meta.story({
  play: async ({ canvas, canvasElement }) => {
    for (const button of canvas.getAllByRole('button')) {
      await expect(button.offsetHeight).toBe(36);
    }
    for (const box of canvasElement.querySelectorAll('[data-box]')) {
      await expect(box.scrollWidth).toBe(box.clientWidth);
    }
  },
  render: () => (
    <div className="w-85 space-y-4">
      <div className="flex justify-between gap-4" data-box>
        <p>Quarterly results for every region we sell in</p>
        <div className="flex gap-2">
          <Button>View details</Button>
          <Button>Share</Button>
        </div>
      </div>
      <div data-box>
        <table>
          <tbody>
            <tr>
              <td>Quarterly results for every region we sell in</td>
              <td>
                <Button>View full details</Button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <div className="h-24 grow" />
        <Button>Save</Button>
      </div>
    </div>
  ),
});

// The utilities behind these values appear only in packages/ui, so this fails
// if Tailwind stops scanning the package. Keep their class names out of stories.
export const CssCheck = meta.story({
  play: async ({ canvas }) => {
    const style = getComputedStyle(
      canvas.getByRole('button', { name: /button/iu }),
    );
    await expect(style.userSelect).toBe('none');
    await expect(style.cursor).toBe('pointer');
  },
});

// Proves the themeable tokens work: toggling the `dark` class changes the
// primary token's resolved color. Restores the prior state so it's
// order-independent and safe when the toolbar is already on dark.
export const Dark = meta.story({
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: /button/iu });
    const root = document.documentElement;
    const wasDark = root.classList.contains('dark');

    // Finish the color transition each switch starts, or a read sees its start.
    const background = () => {
      for (const animation of button.getAnimations()) animation.finish();
      return getComputedStyle(button).backgroundColor;
    };
    root.classList.remove('dark');
    const light = background();
    root.classList.add('dark');
    const dark = background();
    root.classList.toggle('dark', wasDark);
    background();

    await expect(dark).not.toBe(light);
  },
});

// A consumer's string className overrides the base via cn — the reason cx
// exists rather than string concatenation. A fill override must cover hover
// too, or the hover fill shows under the override's text; the story ends in
// React Aria's hovered state so axe checks it.
export const ClassNameOverride = meta.story({
  args: { className: 'bg-emerald-700 text-white hover:bg-emerald-800' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: /button/iu });
    await expect(button).toHaveClass('bg-emerald-700', 'hover:bg-emerald-800');
    await expect(button).not.toHaveClass('bg-(--btn-bg)');
    await expect(button).not.toHaveClass('hover:bg-(--btn-hover)');
    button.dataset.hovered = 'true';
  },
});

// A render-function className (React Aria's state-driven form) resolves through
// cx's composeRenderProps path.
export const RenderPropClassName = meta.story({
  args: { className: () => 'bg-fuchsia-700 text-white hover:bg-fuchsia-800' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: /button/iu });
    await expect(button).toHaveClass('bg-fuchsia-700', 'hover:bg-fuchsia-800');
    await expect(button).not.toHaveClass('bg-(--btn-bg)');
    await expect(button).not.toHaveClass('hover:bg-(--btn-hover)');
    button.dataset.hovered = 'true';
  },
});

export const FocusRing = meta.story({
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: /button/iu });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    const style = getComputedStyle(button);
    await expect(style.outlineStyle).toBe('solid');
    await expect(style.outlineWidth).toBe('3px');
    // The transition fades outline-color in from currentColor.
    await Promise.all(button.getAnimations().map((a) => a.finished));
    await expect(style.outlineColor).toBe(tokenColor('--ring'));
    await expect(style.boxShadow).toBe('none');
  },
});

// One glyph keeps the button narrower and shorter than 44px on its own.
export const TargetSize = meta.story({
  args: { 'aria-label': 'Add', children: '+', size: 'icon-sm' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Add' });
    await expect(button.getBoundingClientRect().width).toBeLessThan(44);
    const after = getComputedStyle(button, '::after');
    await expect(after.position).toBe('absolute');
    // The button is smaller than 44px both ways, so the minimum sets both.
    await expect(after.height).toBe('44px');
    await expect(after.width).toBe('44px');
  },
});

export const WithoutTargetSize = meta.story({
  args: {
    'aria-label': 'Add',
    children: '+',
    size: 'icon-sm',
    targetSize: false,
  },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Add' });
    await expect(getComputedStyle(button, '::after').position).not.toBe(
      'absolute',
    );
  },
});

export const RightToLeft = meta.story({
  args: { children: 'زر' },
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'زر' });
    await expect(getComputedStyle(button).direction).toBe('rtl');
  },
});
