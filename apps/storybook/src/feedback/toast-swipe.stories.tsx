import type { ToastCloseReason } from '@oakoss/ui/components/ui/feedback/toast/toast';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import { finished } from '#/overlays/overlay-test';

import { Demo, demoStore, findToast, gone, resetDemoStore } from './toast-demo';

function pointer(
  type: string,
  target: Element,
  x: number,
  y: number,
  pointerType: string,
  { isPrimary = true, pointerId = 7 } = {},
) {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      button: 0,
      clientX: x,
      clientY: y,
      isPrimary,
      pointerId,
      pointerType,
    }),
  );
}

async function showOne({ hasAction = false } = {}) {
  const onClose = fn<(reason: ToastCloseReason) => void>();
  if (hasAction) {
    demoStore.show('Saved', {
      action: {
        label: 'Undo',
        onPress: () => Promise.withResolvers<undefined>().promise,
      },
      onClose,
    });
  } else {
    demoStore.show('Saved', { duration: Infinity, onClose });
  }
  const toast = await findToast('Saved');
  // The enter transition starts a frame after mount.
  await waitFor(async () => {
    await expect(toast).not.toHaveAttribute('data-entering');
  });
  await finished(toast);
  return { onClose, toast };
}

async function sprangBack(toast: HTMLElement) {
  await finished(toast);
  await expect(toast).toBeInTheDocument();
  await expect(toast).not.toHaveAttribute('data-exiting');
  await expect(getComputedStyle(toast).transform).toMatch(
    /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/u,
  );
}

// Presses at the target's center, moves by (dx, dy) in four steps, holds for
// `ms`, then lifts or cancels.
async function swipe(
  target: Element,
  [dx, dy]: readonly [number, number],
  {
    end = 'pointerup',
    ms = 0,
    pointerType = 'touch',
  }: { end?: string; ms?: number; pointerType?: string } = {},
) {
  const box = target.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  pointer('pointerdown', target, x, y, pointerType);
  for (const step of [1, 2, 3, 4]) {
    pointer(
      'pointermove',
      target,
      x + (dx * step) / 4,
      y + (dy * step) / 4,
      pointerType,
    );
  }
  if (ms > 0) {
    await new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }
  pointer(end, target, x + dx, y + dy, pointerType);
}

const meta = {
  beforeEach: resetDemoStore,
  component: Demo,
  title: 'Feedback/Toast/Swipe',
} satisfies Meta<typeof Demo>;

export default meta;

type Story = StoryObj<typeof meta>;

// The toast follows the finger toward the stack's side, and past 45px it
// leaves that way, closed by the user.
export const SwipeCloses: Story = {
  play: async () => {
    const { onClose, toast } = await showOne();
    const box = toast.getBoundingClientRect();
    pointer('pointerdown', toast, box.left + 10, box.top + 10, 'touch');
    pointer('pointermove', toast, box.left + 10, box.top + 40, 'touch');
    await expect(toast).toHaveAttribute('data-swiping');
    await expect(getComputedStyle(toast).transform).toBe(
      'matrix(1, 0, 0, 1, 0, 30)',
    );
    pointer('pointermove', toast, box.left + 10, box.top + 70, 'touch');
    pointer('pointerup', toast, box.left + 10, box.top + 70, 'touch');
    await expect(toast).not.toHaveAttribute('data-swiping');
    // On past where the finger let go.
    await expect(toast.style.getPropertyValue('--toast-swipe')).toBe(
      'translate(0, calc(60px + 100%))',
    );
    await gone('Saved');
    await expect(onClose).toHaveBeenCalledWith('user');
  },
};

// Toward the edge the stack is aligned to.
export const SwipeTowardAlignedEdge: Story = {
  play: async () => {
    const { toast } = await showOne();
    await swipe(toast, [60, 0]);
    await expect(toast.style.getPropertyValue('--toast-swipe')).toBe(
      'translate(calc(60px + 100%), 0)',
    );
    await gone('Saved');
  },
};

export const StartAligned: Story = {
  args: { placement: 'bottom start' },
  play: async () => {
    const { toast } = await showOne();
    await swipe(toast, [60, 0]);
    await sprangBack(toast);
    await swipe(toast, [-60, 0]);
    await gone('Saved');
  },
};

// In a right-to-left locale, start is the right edge.
export const StartAlignedRightToLeft: Story = {
  args: { placement: 'bottom start' },
  globals: { locale: 'ar-EG' },
  play: async () => {
    const { toast } = await showOne();
    await swipe(toast, [-60, 0]);
    await sprangBack(toast);
    await swipe(toast, [60, 0]);
    await gone('Saved');
  },
};

export const TopSwipesUp: Story = {
  args: { placement: 'top end' },
  play: async () => {
    const { toast } = await showOne();
    await swipe(toast, [0, 60]);
    await sprangBack(toast);
    await swipe(toast, [0, -60]);
    await gone('Saved');
  },
};

// A centered stack has no near inline edge, so it swipes only toward its side.
export const CenteredSwipesOnlyToSide: Story = {
  args: { placement: 'bottom center' },
  play: async () => {
    const { toast } = await showOne();
    await swipe(toast, [100, 0], { ms: 10 });
    await sprangBack(toast);
    await swipe(toast, [-100, 0], { ms: 10 });
    await sprangBack(toast);
    await swipe(toast, [0, 60]);
    await gone('Saved');
  },
};

// A pull away from the edges springs back, however hard.
export const AwayFromEdgesStays: Story = {
  play: async () => {
    const { onClose, toast } = await showOne();
    await swipe(toast, [0, -150], { ms: 10 });
    await sprangBack(toast);
    await swipe(toast, [-150, 0], { ms: 10 });
    await sprangBack(toast);
    await expect(onClose).not.toHaveBeenCalled();
  },
};

// Short of 45px, a slow swipe springs back and a quick flick closes.
export const FlickCloses: Story = {
  play: async () => {
    const { toast } = await showOne();
    await swipe(toast, [0, 30], { ms: 400 });
    await sprangBack(toast);
    await swipe(toast, [0, 30]);
    await gone('Saved');
  },
};

// A cancelled pointer, as when the browser takes over a gesture, springs back.
export const CancelSpringsBack: Story = {
  play: async () => {
    const { toast } = await showOne();
    await swipe(toast, [0, 100], { end: 'pointercancel' });
    await sprangBack(toast);
  },
};

// A mouse drag selects text rather than swiping.
export const MouseDoesNotSwipe: Story = {
  play: async () => {
    const { toast } = await showOne();
    await swipe(toast, [0, 100], { pointerType: 'mouse' });
    await expect(toast).not.toHaveAttribute('data-swiping');
    await sprangBack(toast);
  },
};

// A swipe that starts on a control leaves the toast in place, even on a
// pending button, which lets pointer events through.
export const ControlDoesNotSwipe: Story = {
  play: async () => {
    const { onClose, toast } = await showOne({ hasAction: true });
    const undo = screen.getByRole('button', { name: 'Undo' });
    await swipe(undo, [0, 100]);
    await userEvent.click(undo);
    await waitFor(async () => {
      await expect(undo).toHaveAttribute('data-pending');
    });
    await swipe(undo, [0, 100]);
    await expect(toast).not.toHaveAttribute('data-swiping');
    await expect(getComputedStyle(toast).transform).toBe('none');
    await expect(onClose).not.toHaveBeenCalledWith('user');
  },
};

// The toast swipes again after springing back.
export const SwipesAgain: Story = {
  play: async () => {
    const { toast } = await showOne();
    await swipe(toast, [0, 20], { ms: 400 });
    await sprangBack(toast);
    await swipe(toast, [0, 60]);
    await waitFor(async () => {
      await expect(toast).toHaveAttribute('data-exiting');
    });
  },
};

// Only the finger that started the swipe moves the toast; a second one, or
// another touch landing, does nothing.
export const OtherPointersIgnored: Story = {
  play: async () => {
    const { onClose, toast } = await showOne();
    const box = toast.getBoundingClientRect();
    const [x, y] = [box.left + 10, box.top + 10];
    const stray = { isPrimary: false, pointerId: 6 };
    pointer('pointerdown', toast, x, y, 'touch', stray);
    pointer('pointermove', toast, x, y + 100, 'touch', stray);
    await expect(toast).not.toHaveAttribute('data-swiping');
    pointer('pointerup', toast, x, y + 100, 'touch', stray);
    pointer('pointerdown', toast, x, y, 'touch');
    pointer('pointermove', toast, x, y + 5, 'touch');
    const other = { isPrimary: false, pointerId: 8 };
    pointer('pointerdown', toast, x + 20, y, 'touch', other);
    pointer('pointermove', toast, x + 20, y + 200, 'touch', other);
    pointer('pointerup', toast, x + 20, y + 200, 'touch', other);
    await expect(getComputedStyle(toast).transform).toBe(
      'matrix(1, 0, 0, 1, 0, 5)',
    );
    pointer('pointerdown', toast, x, y, 'touch', { pointerId: 9 });
    pointer('pointermove', toast, x, y + 200, 'touch', { pointerId: 9 });
    await expect(getComputedStyle(toast).transform).toBe(
      'matrix(1, 0, 0, 1, 0, 5)',
    );
    pointer('pointerup', toast, x, y + 5, 'touch');
    await sprangBack(toast);
    pointer('pointerup', toast, x, y + 200, 'touch', { pointerId: 9 });
    await sprangBack(toast);
    await expect(onClose).not.toHaveBeenCalled();
  },
};

// A toast pushed out of sight mid-swipe springs back and stays.
export const HiddenMidSwipe: Story = {
  args: { visible: 1 },
  play: async () => {
    const { onClose, toast } = await showOne();
    const box = toast.getBoundingClientRect();
    const [x, y] = [box.left + 10, box.top + 10];
    pointer('pointerdown', toast, x, y, 'touch');
    pointer('pointermove', toast, x, y + 30, 'touch');
    demoStore.show('Newer', { duration: Infinity });
    await waitFor(async () => {
      await expect(toast).toHaveAttribute('aria-hidden', 'true');
    });
    await expect(toast).not.toHaveAttribute('data-swiping');
    pointer('pointerup', toast, x, y + 100, 'touch');
    await finished(toast);
    await expect(toast).not.toHaveAttribute('data-exiting');
    await expect(onClose).not.toHaveBeenCalled();
  },
};

// A toast closed mid-swipe still fades out.
export const ClosedMidSwipe: Story = {
  play: async () => {
    const { toast } = await showOne();
    const box = toast.getBoundingClientRect();
    pointer('pointerdown', toast, box.left + 10, box.top + 10, 'touch');
    pointer('pointermove', toast, box.left + 10, box.top + 40, 'touch');
    demoStore.dismiss();
    await waitFor(async () => {
      await expect(toast).toHaveAttribute('data-exiting');
    });
    await expect(toast).not.toHaveAttribute('data-swiping');
    await expect(
      toast
        .getAnimations()
        .map((animation) =>
          animation instanceof CSSTransition
            ? animation.transitionProperty
            : '',
        ),
    ).toContain('opacity');
    // A closing toast takes no new swipe.
    pointer('pointerdown', toast, box.left + 10, box.top + 10, 'touch');
    pointer('pointermove', toast, box.left + 10, box.top + 60, 'touch');
    await expect(toast).not.toHaveAttribute('data-swiping');
    pointer('pointerup', toast, box.left + 10, box.top + 60, 'touch');
    await gone('Saved');
  },
};
