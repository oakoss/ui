import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  Stepper,
  type StepperStep,
} from '@oakoss/ui/components/ui/navigation/stepper';
import { RouterProvider } from 'react-aria-components';
import { expect, fn, userEvent, within } from 'storybook/test';

import { part } from '#/helpers/parts';

const importSteps: StepperStep[] = [
  { href: '#map', id: 'map', label: 'Map fields' },
  {
    description: '412 people found',
    href: '#preview',
    id: 'preview',
    label: 'Preview',
  },
  { description: '3 need review', id: 'review', label: 'Review' },
  { id: 'photos', isOptional: true, label: 'Add photos' },
  { href: '#commit', id: 'commit', label: 'Commit' },
];

const meta = {
  args: { 'aria-label': 'Import', currentStep: 'review', steps: importSteps },
  component: Stepper<string>,
  title: 'Navigation/Stepper',
} satisfies Meta<typeof Stepper<string>>;

export default meta;

type Story = StoryObj<typeof meta>;

function item(id: string) {
  const found = [...part('stepper-list').children].find((child) =>
    child.textContent.includes(id),
  );
  if (!(found instanceof HTMLElement)) throw new TypeError(`No ${id}`);
  return found;
}

// Each step says where it stands in words, and only the current one is marked.
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Import' })).toBeVisible();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(5);
    await expect(canvas.getAllByRole('listitem', { current: 'step' })).toEqual([
      item('Review'),
    ]);
    await expect(item('Review')).toHaveTextContent(
      'Current: Review3 need review',
    );
    await expect(item('Commit')).toHaveTextContent('Not started: Commit');
    const preview = canvas.getByRole('link', { name: 'Completed: Preview' });
    await expect(preview).toHaveAccessibleDescription('412 people found');
    await expect(part('stepper-compact')).not.toBeVisible();
  },
};

const navigate = fn<(path: string) => void>();
const onPress = fn<() => void>();

// The current step is never a link, and a step with onPress is a button, or a
// link that runs it too.
export const Pressable: Story = {
  args: {
    currentStep: 'preview',
    steps: importSteps.map((step) =>
      step.id === 'map'
        ? { id: step.id, label: step.label, onPress }
        : { ...step, onPress },
    ),
  },
  play: async ({ canvas }) => {
    navigate.mockClear();
    onPress.mockClear();
    await expect(canvas.queryByRole('link', { name: /Preview/u })).toBeNull();
    await userEvent.tab();
    await expect(
      canvas.getByRole('button', { name: 'Completed: Map fields' }),
    ).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(onPress).toHaveBeenCalledTimes(1);
    await userEvent.click(
      canvas.getByRole('link', { name: 'Not started: Commit' }),
    );
    await expect(onPress).toHaveBeenCalledTimes(2);
    await expect(navigate).toHaveBeenCalledExactlyOnceWith(
      '#commit',
      undefined,
    );
  },
  render: (args) => (
    <RouterProvider navigate={navigate}>
      <Stepper {...args} />
    </RouterProvider>
  ),
};

// A step's own status beats the one its place implies, the current step's
// included, so an import can stop, fail or be reopened part way.
export const Statuses: Story = {
  args: {
    currentStep: 'preview',
    steps: [
      { id: 'map', label: 'Map fields', status: 'error' },
      { id: 'preview', label: 'Preview', status: 'complete' },
      { id: 'review', label: 'Review', status: 'complete' },
      { id: 'commit', label: 'Commit', status: 'working' },
      { id: 'share', label: 'Share' },
    ],
  },
  play: async () => {
    await expect(item('Map')).toHaveTextContent('Needs attention: Map fields');
    await expect(item('Preview')).toHaveTextContent(
      'Current: Completed: Preview',
    );
    await expect(item('Review')).toHaveTextContent('Completed: Review');
    await expect(item('Commit')).toHaveTextContent('In progress: Commit');
  },
  tags: ['forced-colors'],
};

export const Vertical: Story = {
  args: { orientation: 'vertical' },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('[data-slot=stepper-compact]'),
    ).toBeNull();
    await expect(item('Preview').getBoundingClientRect().top).toBe(
      item('Map').getBoundingClientRect().bottom,
    );
  },
  // Too narrow for a horizontal one, which a vertical one doesn't mind.
  render: (args) => (
    <div className="w-60">
      <Stepper {...args} />
    </div>
  ),
};

export const RightToLeft: Story = {
  globals: { locale: 'ar-EG' },
  play: async () => {
    await expect(item('Preview').getBoundingClientRect().right).toBe(
      item('Map').getBoundingClientRect().left,
    );
  },
};

// Its own width decides, not the screen's: a sidebar can be narrow anywhere.
export const Narrow: Story = {
  args: {
    steps: importSteps.map((step) =>
      step.id === 'review' ? { ...step, status: 'error' } : step,
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('list')).toBeNull();
    await expect(part('stepper-compact')).toHaveTextContent(
      'Step 3 of 5Needs attention: Review3 need review',
    );
    await expect(canvas.getByRole('group', { name: 'Import' })).toBeVisible();
  },
  render: (args) => (
    <div className="w-72">
      <Stepper {...args} />
    </div>
  ),
};

// With no current step, only the steps the app calls complete count.
export const Finished: Story = {
  args: {
    currentStep: null,
    steps: importSteps.map((step) =>
      step.id === 'photos' ? step : { ...step, status: 'complete' },
    ),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole('listitem', { current: 'step' }),
    ).toBeNull();
    await expect(part('stepper-compact')).toHaveTextContent(
      '4 of 5 steps completed',
    );
  },
  render: (args) => (
    <div className="w-72">
      <Stepper {...args} />
    </div>
  ),
};

// Each count of steps lists them from the width it needs, and shows one form
// at a time. A label too long for its step breaks inside it.
export const Fits: Story = {
  play: async ({ canvas }) => {
    const listed = canvas.getAllByRole('group', { name: /list/u });
    for (const group of listed) {
      await expect(part('stepper-list', group)).toBeVisible();
      await expect(part('stepper-compact', group)).not.toBeVisible();
      for (const target of within(group).getAllByRole('button')) {
        const step = target.closest('li');
        await expect(target.getBoundingClientRect().right).toBeLessThanOrEqual(
          step?.getBoundingClientRect().right ?? 0,
        );
      }
    }
    const short = canvas.getAllByRole('group', { name: /short/u });
    for (const group of short) {
      await expect(part('stepper-list', group)).not.toBeVisible();
      await expect(part('stepper-compact', group)).toBeVisible();
    }
  },
  render: () => (
    <>
      <Counted className="w-sm" count={3} form="list" />
      <Counted className="w-xl" count={5} form="list" />
      <Counted className="w-3xl" count={7} form="list" />
      <Counted className="w-5xl" count={9} form="list" />
      <Counted className="w-xs" count={3} form="short" />
      <Counted className="w-lg" count={4} form="short" />
      <Counted className="w-2xl" count={6} form="short" />
      <Counted className="w-4xl" count={8} form="short" />
    </>
  ),
};

function Counted({
  className,
  count,
  form,
}: {
  className: string;
  count: number;
  form: string;
}) {
  return (
    <Stepper
      aria-label={`${String(count)} steps, ${form}`}
      className={className}
      currentStep="2"
      steps={Array.from({ length: count }, (_, index) => ({
        id: String(index),
        label: 'Transcriptionsverification',
        onPress: () => {},
      }))}
    />
  );
}

// A parent that shrinks to fit its content would otherwise give it no width,
// or, given a fixed one, scroll a narrow phone sideways.
export const InShrinkingParent: Story = {
  play: async ({ canvas }) => {
    const [roomy, narrow] = canvas.getAllByRole('group');
    await expect(roomy?.offsetWidth).toBe(320);
    await expect(narrow?.offsetWidth).toBe(240);
  },
  render: (args) => (
    <>
      <div className="w-fit">
        <Stepper {...args} />
      </div>
      <div className="w-60">
        <div className="w-fit">
          <Stepper {...args} />
        </div>
      </div>
    </>
  ),
};
