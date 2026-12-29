import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import { expect, screen } from 'storybook/test';

import preview from '../../.storybook/preview';

const meta = preview.meta({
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
});

// The exemption still reaches a story that sets its own axe rules.
export const OwnRules = meta.story({
  parameters: {
    a11y: { config: { rules: [{ enabled: true, id: 'region' }] } },
    docsFrame: true,
  },
  play: async () => {
    await expect(
      await screen.findByRole('menuitem', { name: 'Share' }),
    ).toHaveAccessibleDescription('Visible to your team');
  },
});
