import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import { expect, screen } from 'storybook/test';

const meta = {
  render: () => (
    <DropdownMenuTrigger defaultOpen>
      <Button variant="outline">Options</Button>
      <DropdownMenu aria-label="Options">
        <DropdownMenuItem description="Visible to your team" id="share">
          Share
        </DropdownMenuItem>
      </DropdownMenu>
    </DropdownMenuTrigger>
  ),
  title: 'Internal/Label in name',
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

// The exemption still reaches a story that sets its own axe rules.
export const OwnRules: Story = {
  parameters: {
    a11y: { config: { rules: [{ enabled: true, id: 'region' }] } },
    docsFrame: true,
  },
  play: async () => {
    await expect(
      await screen.findByRole('menuitem', { name: 'Share' }),
    ).toHaveAccessibleDescription('Visible to your team');
  },
};
