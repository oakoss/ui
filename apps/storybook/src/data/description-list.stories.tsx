import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  DescriptionList,
  DescriptionListDetails,
  DescriptionListItem,
  DescriptionListTerm,
} from '@oakoss/ui/components/ui/data/description-list';
import { ContextualHelp } from '@oakoss/ui/components/ui/overlays/contextual-help';
import { expect } from 'storybook/test';

import { phoneViewport } from '#/helpers/viewport';

const reference = 'T624149601183392746551'.repeat(4);

const meta = {
  component: DescriptionList,
  render: (args) => (
    <DescriptionList {...args} className="max-w-md">
      <DescriptionListItem>
        <DescriptionListTerm>Occupations</DescriptionListTerm>
        <DescriptionListDetails>Clerk, 1904</DescriptionListDetails>
        <DescriptionListDetails>Store manager, 1909</DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>Place</DescriptionListTerm>
        <DescriptionListDetails>Nashville</DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>
          Everyone counted in the household that year
        </DescriptionListTerm>
        <DescriptionListDetails>Thomas Bell</DescriptionListDetails>
        <DescriptionListDetails>Alex Bell</DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>
          Informant{' '}
          <ContextualHelp helpLabel="About informants">
            Who answered the questions.
          </ContextualHelp>
        </DescriptionListTerm>
        <DescriptionListDetails>Not named</DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>Reference</DescriptionListTerm>
        <DescriptionListDetails>{reference}</DescriptionListDetails>
      </DescriptionListItem>
    </DescriptionList>
  ),
  title: 'Data/Description List',
} satisfies Meta<typeof DescriptionList>;

export default meta;

type Canvas = Parameters<NonNullable<Story['play']>>[0]['canvas'];

type Story = StoryObj<typeof meta>;

function boxes(canvas: Canvas) {
  const box = (text: string) => canvas.getByText(text).getBoundingClientRect();
  return {
    clerk: box('Clerk, 1904'),
    manager: box('Store manager, 1909'),
    occupations: box('Occupations'),
    place: box('Place'),
    town: box('Nashville'),
  };
}

async function staysInside(value: HTMLElement) {
  await expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
  const list = value.closest('dl')?.getBoundingClientRect();
  await expect(value.getBoundingClientRect().right).toBeLessThanOrEqual(
    list?.right ?? 0,
  );
}

// The first text node's box.
function textBox(element: HTMLElement) {
  const range = document.createRange();
  range.selectNode(element.firstChild ?? element);
  return range.getBoundingClientRect();
}

// Each value sits under its label, and a long one wraps inside the list.
export const Default: Story = {
  play: async ({ canvas }) => {
    const { clerk, manager, occupations } = boxes(canvas);
    await expect(clerk.top).toBeGreaterThanOrEqual(occupations.bottom);
    await expect(manager.top).toBeGreaterThanOrEqual(clerk.bottom);
    await expect(clerk.left).toBe(occupations.left);
    await staysInside(canvas.getByText(reference));
    await expect(canvas.getAllByRole('term')).toHaveLength(5);
    await expect(canvas.getAllByRole('definition')).toHaveLength(7);
  },
};

// Labels share one column, and a label's values line up under each other, also
// when the label wraps. One holding a help button stays on its value's line.
export const Horizontal: Story = {
  args: { orientation: 'horizontal' },
  play: async ({ canvas }) => {
    const { clerk, manager, occupations, place, town } = boxes(canvas);
    await expect(clerk.top).toBe(occupations.top);
    await expect(clerk.left).toBeGreaterThan(occupations.right);
    await expect(manager.left).toBe(clerk.left);
    await expect(town.left).toBe(clerk.left);
    await expect(place.width).toBe(occupations.width);
    const thomas = canvas.getByText('Thomas Bell').getBoundingClientRect();
    const alex = canvas.getByText('Alex Bell').getBoundingClientRect();
    await expect(alex.top - thomas.bottom).toBeLessThan(2);
    // Text, not boxes: the button makes its label's box taller.
    const informant = textBox(canvas.getByText(/^Informant/u));
    const named = textBox(canvas.getByText('Not named'));
    await expect(informant.bottom).toBeCloseTo(named.bottom, 0);
    await staysInside(canvas.getByText(reference));
  },
};

// Two labels share a value from the first one's line, a hidden item stays
// hidden, and neither a row gap nor a pair without an item stretches the list.
export const HorizontalCombinations: Story = {
  args: { orientation: 'horizontal' },
  play: async ({ canvas }) => {
    const box = (text: string) =>
      canvas.getByText(text).getBoundingClientRect();
    await expect(box('Shared').top).toBe(box('Born').top);
    await expect(box('Baptized').top).toBeGreaterThanOrEqual(
      box('Born').bottom,
    );
    await expect(canvas.getByText('Private')).not.toBeVisible();
    for (const list of canvas.getAllByTestId('list')) {
      await expect(list.getBoundingClientRect().height).toBeLessThan(150);
    }
  },
  render: (args) => (
    <div className="flex flex-col gap-8">
      <DescriptionList {...args} data-testid="list">
        <DescriptionListItem>
          <DescriptionListTerm>Born</DescriptionListTerm>
          <DescriptionListTerm>Baptized</DescriptionListTerm>
          <DescriptionListDetails>Shared</DescriptionListDetails>
        </DescriptionListItem>
        <DescriptionListItem className="gap-y-1 md:gap-y-1">
          <DescriptionListTerm>Occupation</DescriptionListTerm>
          <DescriptionListDetails>Clerk</DescriptionListDetails>
        </DescriptionListItem>
        <DescriptionListItem className="hidden">
          <DescriptionListTerm>Notes</DescriptionListTerm>
          <DescriptionListDetails>Private</DescriptionListDetails>
        </DescriptionListItem>
      </DescriptionList>
      <DescriptionList {...args} data-testid="list">
        <DescriptionListTerm>Place</DescriptionListTerm>
        <DescriptionListDetails>Nashville</DescriptionListDetails>
      </DescriptionList>
    </div>
  ),
};

export const HorizontalOnPhone: Story = {
  args: { orientation: 'horizontal' },
  globals: phoneViewport,
  play: async ({ canvas }) => {
    const { clerk, occupations } = boxes(canvas);
    await expect(clerk.top).toBeGreaterThanOrEqual(occupations.bottom);
    await expect(clerk.left).toBe(occupations.left);
  },
};

export const RightToLeft: Story = {
  args: { orientation: 'horizontal' },
  globals: { locale: 'ar-EG' },
  play: async ({ canvas }) => {
    const { clerk, occupations } = boxes(canvas);
    await expect(clerk.right).toBeLessThan(occupations.left);
  },
};
