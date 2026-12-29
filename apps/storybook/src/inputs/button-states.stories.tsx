import type { Meta, StoryObj } from '@storybook/react-vite';

import * as Icon from '@oakoss/ui/components/icons';
import { Spinner } from '@oakoss/ui/components/ui/feedback/spinner';
import { Button, buttonStyles } from '@oakoss/ui/components/ui/inputs/button';
import { ButtonContext, Link } from 'react-aria-components';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

const meta = {
  args: { children: 'Save', onPress: fn<() => void>() },
  component: Button,
  title: 'Inputs/Button/States',
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

// A press shrinks the button, except an open trigger, which React Aria keeps
// pressed while its overlay is open. Dialog and popover triggers set
// aria-expanded without aria-haspopup.
export const Pressed: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Save' });
    const scale = async () => {
      await Promise.all(button.getAnimations().map((a) => a.finished));
      return getComputedStyle(button).scale;
    };
    button.toggleAttribute('data-pressed', true);
    await expect(
      button
        .getAnimations()
        .some(
          (a) => a instanceof CSSTransition && a.transitionProperty === 'scale',
        ),
    ).toBe(true);
    await expect(await scale()).toBe('0.97');
    button.setAttribute('aria-expanded', 'true');
    // Snapped, not eased, so a popup placed from the box as it opens lands on it.
    await expect(button.getAnimations()).toEqual([]);
    await expect(getComputedStyle(button).scale).toBe('1');
    button.setAttribute('aria-haspopup', 'menu');
    await expect(await scale()).toBe('1');
    button.setAttribute('aria-expanded', 'false');
    await expect(await scale()).toBe('0.97');
  },
};

export const Pending: Story = {
  args: { isPending: true },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole('button', { name: /save/iu });
    const progress = canvas.getByRole('progressbar', { name: 'Pending' });
    await expect(button).toContainElement(progress);
    await expect(button).toHaveAttribute('data-pending');
    const label = canvas.getByText('Save');
    await expect(getComputedStyle(label).opacity).toBe('0');
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.click(button);
    await expect(args.onPress).not.toHaveBeenCalled();
    await expect(button).toHaveFocus();
  },
};

const runningAction: { finish?: () => void } = {};

// A submit Button in a form running an action is pending until the action
// settles; other Buttons, and one given isPending={false}, aren't.
export const PendingFormAction: Story = {
  play: async ({ canvas }) => {
    const send = canvas.getByRole('button', { name: /^Send/u });
    await userEvent.click(send);
    await waitFor(async () => {
      await expect(send).toHaveAttribute('data-pending');
    });
    for (const name of ['Preview', 'Draft', 'Elsewhere']) {
      await expect(canvas.getByRole('button', { name })).not.toHaveAttribute(
        'data-pending',
      );
    }
    runningAction.finish?.();
    await waitFor(async () => {
      await expect(send).not.toHaveAttribute('data-pending');
    });
  },
  render: () => (
    <form
      action={() => {
        const { promise, resolve } = Promise.withResolvers<undefined>();
        runningAction.finish = () => {
          resolve(undefined);
        };
        return promise;
      }}
      className="flex gap-2"
    >
      <Button type="submit">Send</Button>
      <Button isPending={false} type="submit" variant="outline">
        Draft
      </Button>
      <Button variant="outline">Preview</Button>
      <Button form="elsewhere" type="submit" variant="outline">
        Elsewhere
      </Button>
    </form>
  ),
};

// Pending from React Aria's ButtonContext still applies when isPending is left
// unset.
export const PendingFromContext: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: /^Save/u }),
    ).toHaveAttribute('data-pending');
  },
  render: () => (
    <ButtonContext value={{ isPending: true }}>
      <Button type="submit">Save</Button>
    </ButtonContext>
  ),
};

export const PendingLabel: Story = {
  args: { isPending: true, pendingLabel: 'Saving' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('progressbar', { name: 'Saving' }),
    ).toBeVisible();
  },
};

// React Aria adds the spinner to a named button's name while it's pending, by
// id, so an icon-only button still says what it is and that it's busy.
export const PendingIconOnly: Story = {
  args: {
    'aria-label': 'Close',
    children: <Icon.X />,
    isPending: true,
    size: 'icon',
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Close Pending' }),
    ).toBeVisible();
  },
};

// A Spinner in the button's own content doesn't take the loader's id, so the
// button still names itself with its pending label.
export const PendingWithSpinnerContent: Story = {
  args: {
    'aria-label': 'Sync',
    children: <Spinner label="Syncing" />,
    isPending: true,
    size: 'icon',
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Sync Pending' }),
    ).toBeVisible();
    const ids = canvas
      .getAllByRole('progressbar', { hidden: true })
      .map((element) => element.id)
      .filter(Boolean);
    await expect(new Set(ids).size).toBe(ids.length);
  },
};

export const PendingKeepsWidth: Story = {
  args: { children: 'Save changes' },
  play: async ({ canvas }) => {
    const [idle, pending] = canvas
      .getAllByRole('button')
      .map((button) => button.getBoundingClientRect().width);
    await expect(pending).toBeCloseTo(idle ?? 0, 1);
  },
  render: (args) => (
    <div className="flex gap-3">
      <Button {...args} />
      <Button {...args} isPending />
    </div>
  ),
};

// The loader is positioned against the button even without the hit-area
// recipe, which also sets `relative`.
export const PendingWithoutTargetSize: Story = {
  args: { isPending: true, targetSize: false },
  play: async ({ canvas }) => {
    const button = canvas
      .getByRole('button', { name: /save/iu })
      .getBoundingClientRect();
    const loader = canvas.getByRole('progressbar').getBoundingClientRect();
    await expect(loader.left).toBeGreaterThanOrEqual(button.left);
    await expect(loader.right).toBeLessThanOrEqual(button.right);
  },
};

export const PendingIgnoresHover: Story = {
  args: { isPending: true },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: /save/iu });
    const rest = getComputedStyle(button).backgroundColor;
    await userEvent.hover(button);
    for (const animation of button.getAnimations()) animation.finish();
    await expect(getComputedStyle(button).backgroundColor).toBe(rest);
  },
};

export const Disabled: Story = {
  args: { isDisabled: true },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Save' });
    await expect(button).toBeDisabled();
    await expect(getComputedStyle(button).opacity).toBe('0.5');
    await expect(getComputedStyle(button).pointerEvents).toBe('none');
  },
};

export const DisabledLink: Story = {
  play: async ({ canvas }) => {
    const link = canvas.getByText('Docs');
    await expect(getComputedStyle(link).opacity).toBe('0.5');
  },
  render: () => (
    <Link className={buttonStyles({ variant: 'outline' })} href="#" isDisabled>
      Docs
    </Link>
  ),
};

// In forced colors only the focused button has an outline: one on every
// button would leave its color as the only sign of focus.
export const ForcedColorsFocus: Story = {
  play: async ({ canvas }) => {
    await expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    const save = canvas.getByRole('button', { name: 'Save' });
    const next = canvas.getByRole('button', { name: 'Next' });
    await userEvent.tab();
    await expect(save).toHaveFocus();
    await expect(getComputedStyle(save).outlineStyle).toBe('solid');
    await expect(getComputedStyle(next).outlineStyle).toBe('none');
    await expect(getComputedStyle(next).borderTopStyle).toBe('solid');
  },
  render: () => (
    <div className="flex gap-3">
      <Button variant="outline">Save</Button>
      <Button variant="ghost">Next</Button>
    </div>
  ),
  tags: ['forced-colors'],
};

// In forced colors a disabled button, or a link styled as one, paints like a
// native disabled button: the system's disabled color, unfaded.
export const ForcedColorsDisabled: Story = {
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async ({ canvas }) => {
    await expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    const native = getComputedStyle(canvas.getByText('Native'));
    const live = getComputedStyle(canvas.getByText('Live'));
    await expect(native.color).not.toBe(live.color);
    for (const element of [
      canvas.getByRole('button', { name: 'Save' }),
      canvas.getByRole('link', { name: 'Docs' }),
    ]) {
      const style = getComputedStyle(element);
      await expect(style.color).toBe(native.color);
      await expect(style.borderTopColor).toBe(native.color);
      await expect(style.opacity).toBe('1');
    }
  },
  render: () => (
    <div className="flex gap-3">
      <Button isDisabled variant="outline">
        Save
      </Button>
      <Link
        className={buttonStyles({ variant: 'outline' })}
        href="#"
        isDisabled
      >
        Docs
      </Link>
      <Link className={buttonStyles({ variant: 'outline' })} href="#">
        Live
      </Link>
      <button disabled type="button">
        Native
      </button>
    </div>
  ),
  tags: ['forced-colors'],
};
