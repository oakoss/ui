import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  CopyButton,
  type CopyResult,
  useCopy,
} from '@oakoss/ui/components/ui/inputs/copy-button';
import { FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import {
  InputGroup,
  InputGroupAddon,
} from '@oakoss/ui/components/ui/inputs/input-group';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import { TextField } from 'react-aria-components';
import { expect, fn, screen, spyOn, userEvent, waitFor } from 'storybook/test';

import { announced, clearAnnouncer, wait } from '#/helpers/announcer';

const citation = '1910 United States census, Nashville, sheet 4';

const meta = {
  args: {
    children: 'Copy citation',
    onResult: fn<(result: CopyResult) => void>(),
    text: citation,
    variant: 'outline',
  },
  beforeEach: () => clearAnnouncer,
  component: CopyButton,
  title: 'Inputs/Copy Button',
} satisfies Meta<typeof CopyButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const IconOnly: Story = {
  args: { 'aria-label': 'Copy citation', children: undefined, size: 'icon' },
};

// Only the icon changes: the name, width and focus stay as they were.
export const Copied: Story = {
  args: { text: () => citation },
  play: async ({ args, canvas }) => {
    const write = spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const button = canvas.getByRole('button', { name: 'Copy citation' });
    const { width } = button.getBoundingClientRect();
    await userEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAttribute('data-result', 'copied'),
    );
    await expect(write).toHaveBeenCalledExactlyOnceWith(citation);
    await expect(args.onResult).toHaveBeenCalledExactlyOnceWith('copied');
    await expect(button.querySelector('.lucide-check')).toBeVisible();
    await expect(button).toHaveAccessibleName('Copy citation');
    await expect(button).toHaveFocus();
    await expect(button.getBoundingClientRect().width).toBe(width);
    await waitFor(() => expect(announced()).toEqual(['Copied']));
  },
};

// A second press shows its result for the full two seconds and is read again.
export const PressedTwice: Story = {
  play: async ({ canvas }) => {
    spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const button = canvas.getByRole('button');
    await userEvent.click(button);
    await wait(1200);
    await userEvent.click(button);
    await wait(1200);
    await expect(button).toHaveAttribute('data-result', 'copied');
    await expect(announced()).toEqual(['Copied', 'Copied']);
    await waitFor(() => expect(button).not.toHaveAttribute('data-result'), {
      timeout: 3000,
    });
  },
};

// A slow first write can settle after the second press's.
export const OutOfOrder: Story = {
  play: async ({ args, canvas }) => {
    const slow = Promise.withResolvers<undefined>();
    spyOn(navigator.clipboard, 'writeText')
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValue();
    const button = canvas.getByRole('button');
    await userEvent.click(button);
    await userEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAttribute('data-result', 'copied'),
    );
    slow.reject(new Error('Refused'));
    await wait(300);
    await expect(button).toHaveAttribute('data-result', 'copied');
    await expect(args.onResult).toHaveBeenCalledExactlyOnceWith('copied');
    await expect(announced()).toEqual(['Copied']);
  },
};

const noRecord = new Error('No record');

// The app's own mistake shows as a failure and still reaches its error log.
export const TextThrows: Story = {
  args: {
    text: () => {
      throw noRecord;
    },
  },
  play: async ({ canvas }) => {
    const report = spyOn(globalThis, 'reportError').mockReturnValue();
    const button = canvas.getByRole('button');
    await userEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAttribute('data-result', 'failed'),
    );
    await expect(report).toHaveBeenCalledExactlyOnceWith(noRecord);
  },
};

export const Refused: Story = {
  play: async ({ args, canvas }) => {
    spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new DOMException('Write permission denied.', 'NotAllowedError'),
    );
    const button = canvas.getByRole('button');
    await userEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAttribute('data-result', 'failed'),
    );
    await expect(args.onResult).toHaveBeenCalledExactlyOnceWith('failed');
    await expect(button.querySelector('.lucide-triangle-alert')).toBeVisible();
    await waitFor(() => expect(announced()).toEqual(['Couldn’t copy']));
  },
};

// A page that isn't secure has no clipboard at all.
export const NoClipboard: Story = {
  play: async ({ canvas }) => {
    spyOn(navigator, 'clipboard', 'get').mockReturnValue(
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the types say it's always there
      undefined as unknown as Clipboard,
    );
    const button = canvas.getByRole('button');
    await userEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAttribute('data-result', 'failed'),
    );
  },
};

// An app that shows a Toast turns the announcement off, or it's read twice.
export const Silent: Story = {
  args: { copiedLabel: '' },
  play: async ({ canvas }) => {
    spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const button = canvas.getByRole('button');
    await userEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAttribute('data-result', 'copied'),
    );
    await wait(300);
    await expect(announced()).toEqual([]);
  },
};

function ShareMenu() {
  const { copy } = useCopy();
  return (
    <DropdownMenuTrigger>
      <Button variant="outline">Share</Button>
      <DropdownMenu>
        <DropdownMenuItem onAction={() => void copy(citation)}>
          Copy link
        </DropdownMenuItem>
      </DropdownMenu>
    </DropdownMenuTrigger>
  );
}

// The menu closes on the press, and the result is still announced.
export const FromMenu: Story = {
  play: async ({ canvas }) => {
    const write = spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await userEvent.click(canvas.getByRole('button', { name: 'Share' }));
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Copy link' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument(),
    );
    await expect(write).toHaveBeenCalledExactlyOnceWith(citation);
    await waitFor(() => expect(announced()).toEqual(['Copied']));
  },
  render: () => <ShareMenu />,
};

export const InInputGroup: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button').getBoundingClientRect();
    const group = canvas
      .getByRole('textbox')
      .parentElement?.getBoundingClientRect();
    await expect(button.height).toBeLessThan(group?.height ?? 0);
    await expect(button.right).toBeLessThan(group?.right ?? 0);
  },
  render: () => (
    <TextField
      className="flex max-w-sm flex-col gap-2"
      isReadOnly
      value="https://example.com/people/thomas-bell"
    >
      <FieldLabel>Share link</FieldLabel>
      <InputGroup>
        <Input />
        <InputGroupAddon align="inline-end">
          <CopyButton
            aria-label="Copy share link"
            size="icon-sm"
            text="https://example.com/people/thomas-bell"
          />
        </InputGroupAddon>
      </InputGroup>
    </TextField>
  ),
};
