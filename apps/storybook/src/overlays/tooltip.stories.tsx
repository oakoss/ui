import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Dialog, DialogTitle } from '@oakoss/ui/components/ui/overlays/dialog';
import {
  Tooltip,
  TooltipTrigger,
} from '@oakoss/ui/components/ui/overlays/tooltip';
import { useEffect, useState } from 'react';
import { Focusable } from 'react-aria-components';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import preview from '../../.storybook/preview';
import {
  exitStarted,
  expectAfter,
  hoverAt,
  hoverFresh,
  leave,
  slowTimeout,
  wait,
} from './overlay-test';
import {
  Centered,
  settledTooltip,
  TooltipDemo,
  type TooltipDemoProps,
} from './tooltip-demo';

const meta = preview
  .type<{ args: TooltipDemoProps }>()
  .meta({
    render: (args) => <TooltipDemo {...args} />,
    title: 'Overlays/Tooltip',
  });

// Keyboard focus opens the tooltip at once, and the trigger is described by
// it; Escape closes it and focus stays on the trigger.
export const FocusOpensAtOnce = meta.story({
  play: async () => {
    await userEvent.tab();
    const trigger = screen.getByRole('button', { name: 'Save' });
    await expect(trigger).toHaveFocus();
    const tooltip = screen.getByRole('tooltip');
    await expect(trigger).toHaveAccessibleDescription('Save your changes');
    await expect(tooltip).toHaveAttribute('data-slot', 'tooltip-content');
    await userEvent.keyboard('{Escape}');
    await waitFor(async () => {
      await expect(screen.queryByRole('tooltip')).toBeNull();
    });
    await expect(trigger).toHaveFocus();
  },
});

// A trigger that isn't a React Aria control, such as a plain link, needs
// Focusable. Ends with its tooltip open above a hover story, which fails if
// withTooltipCooldown stops cooling the shared warm-up.
export const FocusableTrigger = meta.story({
  play: async () => {
    await userEvent.tab();
    const link = screen.getByRole('link', { name: 'Shortcuts' });
    await expect(link).toHaveFocus();
    await expect(link).toHaveAccessibleDescription('Every keyboard shortcut');
  },
  render: () => (
    <Centered>
      <TooltipTrigger>
        <Focusable>
          <a href="#shortcuts">Shortcuts</a>
        </Focusable>
        <Tooltip>Every keyboard shortcut</Tooltip>
      </TooltipTrigger>
    </Centered>
  ),
});

// Hover waits half a second to open and half a second to close, so passing
// over a control doesn't flash its tooltip.
export const HoverDelays = meta.story({
  play: async () => {
    const trigger = screen.getByRole('button', { name: 'Save' });
    const hovered = await hoverFresh(trigger);
    await expect(screen.queryByRole('tooltip')).toBeNull();
    const tooltip = await expectAfter(hovered, 500, () =>
      screen.findByRole('tooltip', undefined, { timeout: slowTimeout }),
    );
    const left = performance.now();
    await userEvent.unhover(trigger);
    await expect(tooltip).not.toHaveAttribute('data-exiting');
    await expectAfter(left, 500, () => exitStarted(tooltip));
    await leave(trigger, 'tooltip');
  },
});

// Tooltips sit on the tooltip layer, above popovers and toasts.
export const Layer = meta.story({
  args: { defaultOpen: true },
  play: async () => {
    const { tooltip } = await settledTooltip();
    await expect(getComputedStyle(tooltip).zIndex).toBe('1600');
  },
});

// A consumer's z-index class or inline z-index wins over the layer.
export const ZIndexOverride = meta.story({
  args: { className: 'z-(--z-toast)', defaultOpen: true },
  play: async () => {
    const { tooltip } = await settledTooltip();
    await expect(getComputedStyle(tooltip).zIndex).toBe('1350');
  },
});

export const StyleZIndex = meta.story({
  args: { defaultOpen: true, style: { zIndex: 1300 } },
  play: async () => {
    const { tooltip } = await settledTooltip();
    await expect(getComputedStyle(tooltip).zIndex).toBe('1300');
  },
});

export const StyleFunction = meta.story({
  args: { defaultOpen: true, style: () => ({ zIndex: 1300 }) },
  play: async () => {
    const { tooltip } = await settledTooltip();
    await expect(getComputedStyle(tooltip).zIndex).toBe('1300');
  },
});

// A consumer's delay and offset reach React Aria. The delay is longer than the
// default, so a dropped prop or a leftover warm-up opens too soon and fails.
export const ConsumerDelay = meta.story({
  args: { delay: 800 },
  play: async () => {
    const trigger = screen.getByRole('button', { name: 'Save' });
    const hovered = await hoverFresh(trigger);
    await expect(screen.queryByRole('tooltip')).toBeNull();
    await expectAfter(hovered, 800, () =>
      screen.findByRole('tooltip', undefined, { timeout: slowTimeout }),
    );
    await leave(trigger, 'tooltip');
  },
});

export const Offset = meta.story({
  args: { defaultOpen: true, offset: 4 },
  play: async () => {
    const { box, trigger } = await settledTooltip();
    await expect(Math.abs(trigger.top - box.bottom - 4)).toBeLessThan(1);
  },
});

// Inside an open dialog the tooltip stays out of the content React Aria makes
// inert, so screen readers and the pointer can still reach it.
export const InsideDialog = meta.story({
  parameters: { docsFrame: true },
  play: async () => {
    await screen.findByRole('dialog', { name: 'Layers' });
    await userEvent.tab();
    const trigger = screen.getByRole('button', { name: 'Merge' });
    await expect(trigger).toHaveFocus();
    const tooltip = await screen.findByRole('tooltip');
    await expect(tooltip.closest('[inert], [aria-hidden=true]')).toBeNull();
    await expect(trigger).toHaveAccessibleDescription('Merge the layers');
  },
  render: () => (
    <Dialog defaultOpen showCloseButton={false}>
      <DialogTitle>Layers</DialogTitle>
      <TooltipTrigger>
        <Button variant="outline">Merge</Button>
        <Tooltip>Merge the layers</Tooltip>
      </TooltipTrigger>
    </Dialog>
  ),
});

// Lets a play function disable the trigger once it has seen the tooltip, so
// no timer races a slow runner.
const trigger: { disable?: () => void } = {};

function DisablesOnCue() {
  const [isDisabled, setIsDisabled] = useState(false);
  useEffect(() => {
    trigger.disable = () => {
      setIsDisabled(true);
    };
    return () => {
      trigger.disable = undefined;
    };
  }, []);
  return (
    <Centered>
      <TooltipTrigger isDisabled={isDisabled}>
        <Button variant="outline">Save</Button>
        <Tooltip>Save your changes</Tooltip>
      </TooltipTrigger>
    </Centered>
  );
}

// Disabling the trigger closes an open tooltip while focus stays on it.
export const DisableWhileOpen = meta.story({
  play: async () => {
    await userEvent.tab();
    await expect(await screen.findByRole('tooltip')).toBeInTheDocument();
    if (!trigger.disable) throw new Error('DisablesOnCue is not mounted');
    trigger.disable();
    await waitFor(
      async () => {
        await expect(screen.queryByRole('tooltip')).toBeNull();
      },
      { timeout: slowTimeout },
    );
    await expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  },
  render: () => <DisablesOnCue />,
});

// Disabling closes a tooltip that was hovered again during its close delay,
// which React Aria reopens without animating.
export const DisableAfterRehover = meta.story({
  play: async () => {
    const save = screen.getByRole('button', { name: 'Save' });
    await hoverFresh(save);
    await screen.findByRole('tooltip', undefined, { timeout: slowTimeout });
    await userEvent.unhover(save);
    await hoverAt(save);
    const tooltip = screen.getByRole('tooltip');
    await wait(400);
    await expect(tooltip).toBeInTheDocument();
    await expect(tooltip).not.toHaveAttribute('data-exiting');
    if (!trigger.disable) throw new Error('DisablesOnCue is not mounted');
    trigger.disable();
    await waitFor(
      async () => {
        await expect(screen.queryByRole('tooltip')).toBeNull();
      },
      { timeout: slowTimeout },
    );
    // A stuck tooltip remounts mid-exit after unmounting.
    await wait(500);
    await expect(screen.queryByRole('tooltip')).toBeNull();
    await leave(save, 'tooltip');
  },
  render: () => <DisablesOnCue />,
});

// A controlled tooltip shows from isOpen and reports Escape.
export const Controlled = meta.story({
  args: { onOpenChange: fn<(isOpen: boolean) => void>() },
  parameters: { docsFrame: true },
  play: async ({ args }) => {
    await expect(await screen.findByRole('tooltip')).toBeInTheDocument();
    screen.getByRole('button', { name: 'Save' }).focus();
    await userEvent.keyboard('{Escape}');
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
  },
  render: (args) => (
    <Centered>
      <TooltipTrigger isOpen onOpenChange={args.onOpenChange}>
        <Button variant="outline">Save</Button>
        <Tooltip>Save your changes</Tooltip>
      </TooltipTrigger>
    </Centered>
  ),
});
