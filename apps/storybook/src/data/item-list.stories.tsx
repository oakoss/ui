import type { Meta, StoryObj } from '@storybook/react-vite';

import * as Icon from '@oakoss/ui/components/icons';
import { StringsProvider } from '@oakoss/ui/components/strings-provider';
import {
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@oakoss/ui/components/ui/data/item';
import {
  ItemList,
  ItemListItem,
  type ItemListProps,
} from '@oakoss/ui/components/ui/data/item-list';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@oakoss/ui/components/ui/overlays/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import { useState } from 'react';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import { announced, clearAnnouncer, wait } from '#/helpers/announcer';
import { part } from '#/helpers/parts';
import { phoneViewport } from '#/helpers/viewport';

import { names, shows } from '../foundations/strings-names';

const sources = [
  { id: 'directory', title: 'City directory, 1904' },
  // A title's own id doesn't cost its checkbox the name.
  { id: 'letter', title: 'Letter to Anna', titleId: 'anna' },
  { id: 'register', title: 'Parish register' },
];

type SourcesProps = {
  initialKeys?: string[];
  onSelectionChange?: (keys: Set<string>) => void;
} & Pick<ItemListProps, 'layout' | 'maxSelected' | 'selectionMode'>;

function DeleteMenu({
  onDelete,
  title,
}: {
  onDelete: () => void;
  title: string;
}) {
  return (
    <DropdownMenuTrigger>
      <Button
        aria-label={`Options for ${title}`}
        intent="neutral"
        size="icon-sm"
        variant="ghost"
      >
        <Icon.Ellipsis />
      </Button>
      <DropdownMenu>
        <DropdownMenuItem onAction={onDelete}>Delete</DropdownMenuItem>
      </DropdownMenu>
    </DropdownMenuTrigger>
  );
}

function Sources({
  initialKeys,
  onSelectionChange: onChange,
  selectionMode = 'none',
  ...props
}: SourcesProps) {
  const [rows, setRows] = useState(sources);
  const [keys, setKeys] = useState(() => new Set(initialKeys));
  return (
    <ItemList
      {...props}
      aria-label="Sources"
      className="max-w-3xl"
      onSelectionChange={(next) => {
        setKeys(next);
        onChange?.(next);
      }}
      selectedKeys={keys}
      selectionMode={selectionMode}
    >
      {rows.map(({ id, title, titleId }) => (
        <ItemListItem href={`#${id}`} id={id} key={id} variant="outline">
          <ItemMedia variant="image">
            <span className="size-full bg-muted" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle id={titleId}>{title}</ItemTitle>
            <ItemDescription>Page 42, second column</ItemDescription>
          </ItemContent>
          <ItemActions>
            <DeleteMenu
              onDelete={() => {
                setRows((all) => all.filter((row) => row.id !== id));
              }}
              title={title}
            />
          </ItemActions>
        </ItemListItem>
      ))}
    </ItemList>
  );
}

const meta = { component: Sources, title: 'Data/Item List' } satisfies Meta<
  typeof Sources
>;

export default meta;

type Story = StoryObj<typeof meta>;

const onSelectionChange = fn<(keys: Set<string>) => void>();

function atCorner(row: HTMLElement) {
  const box = row.getBoundingClientRect();
  return document.elementFromPoint(box.right - 6, box.bottom - 6);
}

async function deleteRow(title: string) {
  await userEvent.click(
    screen.getByRole('button', { name: `Options for ${title}` }),
  );
  await userEvent.click(await screen.findByRole('menuitem'));
  await waitFor(async () => {
    await expect(screen.queryByText(title)).toBeNull();
  });
}

function rowAt(index: number) {
  const row = document.querySelectorAll<HTMLElement>('[role=listitem]')[index];
  if (!row) throw new Error(`No row ${String(index)}`);
  return row;
}

// Each row's link covers it, and there's nothing to select.
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('list', { name: 'Sources' })).toBeVisible();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3);
    await expect(canvas.queryByRole('checkbox')).toBeNull();
    await expect(atCorner(rowAt(0))).toBe(
      canvas.getByRole('link', { name: 'City directory, 1904' }),
    );
  },
};

// The row toggles its checkbox, named by the title, instead of opening, and
// draws its focus ring.
export const Multiple: Story = {
  args: { onSelectionChange, selectionMode: 'multiple' },
  play: async ({ canvas }) => {
    onSelectionChange.mockClear();
    await expect(canvas.queryByRole('link')).toBeNull();
    await expect(getComputedStyle(rowAt(0)).outlineStyle).toBe('none');
    await userEvent.tab();
    await expect(getComputedStyle(rowAt(0)).outlineStyle).toBe('solid');
    const box = canvas.getByRole('checkbox', { name: 'Letter to Anna' });
    const corner = atCorner(rowAt(1));
    if (!corner) throw new Error('Nothing at the corner');
    await userEvent.click(corner);
    await expect(box).toBeChecked();
    await expect(onSelectionChange).toHaveBeenLastCalledWith(
      new Set(['letter']),
    );
    await expect(document.querySelector('[data-slot=item-list-status]')).toBe(
      null,
    );
  },
};

// A choice past the limit is turned down and the reason announced; clearing
// one makes room.
export const Limit: Story = {
  args: { maxSelected: 2, onSelectionChange, selectionMode: 'multiple' },
  play: async ({ canvas }) => {
    clearAnnouncer();
    onSelectionChange.mockClear();
    const [first, second, third] = canvas.getAllByRole('checkbox');
    if (!first || !second || !third) throw new Error('Expected three rows');
    const status = part('item-list-status');
    await expect(status).toHaveTextContent('0 of 2 selected.');
    await userEvent.click(first);
    await expect(status).toHaveTextContent('1 of 2 selected.');
    await waitFor(async () => {
      await expect(announced()).toContain('1 of 2 selected.');
    });
    await userEvent.click(second);
    const full = '2 of 2 selected. Clear one to choose another.';
    await expect(status).toHaveTextContent(full);
    await expect(third).toHaveAccessibleDescription(full);
    clearAnnouncer();
    await userEvent.click(third);
    await expect(third).not.toBeChecked();
    await expect(onSelectionChange).toHaveBeenCalledTimes(2);
    await waitFor(async () => {
      await expect(announced()).toContain(full);
    });
    await userEvent.click(first);
    await userEvent.click(third);
    await expect(onSelectionChange).toHaveBeenLastCalledWith(
      new Set(['letter', 'register']),
    );
  },
};

function Compare() {
  const [isComparing, setIsComparing] = useState(false);
  return (
    <div className="flex flex-col items-start gap-4">
      <Button
        onPress={() => {
          setIsComparing((is) => !is);
        }}
      >
        Compare
      </Button>
      <Sources selectionMode={isComparing ? 'multiple' : 'none'} />
    </div>
  );
}

// Turning selection on keeps each row's element, so nothing inside restarts.
export const SwitchMode: Story = {
  play: async ({ canvas }) => {
    const row = rowAt(0);
    await userEvent.click(canvas.getByRole('button', { name: 'Compare' }));
    await expect(canvas.getAllByRole('checkbox')).toHaveLength(3);
    await expect(rowAt(0)).toBe(row);
  },
  render: () => <Compare />,
};

// Deleting a row from its menu moves focus to the next one, then the one
// before, then the list.
export const FocusAfterDelete: Story = {
  play: async ({ canvas }) => {
    await deleteRow('Letter to Anna');
    await waitFor(async () => {
      await expect(
        canvas.getByRole('link', { name: 'Parish register' }),
      ).toHaveFocus();
    });
    await deleteRow('Parish register');
    await waitFor(async () => {
      await expect(
        canvas.getByRole('link', { name: 'City directory, 1904' }),
      ).toHaveFocus();
    });
    await deleteRow('City directory, 1904');
    await waitFor(async () => {
      await expect(part('item-list-items')).toHaveFocus();
    });
  },
};

function Removals() {
  const [rows, setRows] = useState(sources);
  const remove = () => {
    setRows((all) => all.filter((row) => row.id !== 'letter'));
  };
  return (
    <div className="flex flex-col gap-4">
      <ItemList aria-label="Sources">
        {rows.map(({ id, title }) => (
          <ItemListItem href={`#${id}`} id={id} key={id}>
            <ItemTitle>{title}</ItemTitle>
            <AlertDialogTrigger>
              <Button>Delete {title}</Button>
              <AlertDialog>
                <AlertDialogTitle>Delete it?</AlertDialogTitle>
                <AlertDialogAction onAction={() => removeLetter(remove)}>
                  Confirm
                </AlertDialogAction>
              </AlertDialog>
            </AlertDialogTrigger>
          </ItemListItem>
        ))}
      </ItemList>
      <Button onPress={() => void removeLetter(remove)}>Refresh</Button>
    </div>
  );
}

async function removeLetter(remove: () => void) {
  await wait(50);
  remove();
  await wait(50);
}

// The row goes while its dialog still waits for the delete, which leaves the
// page inert for a moment.
export const FocusAfterSlowDelete: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Delete Letter to Anna' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Confirm' }),
    );
    await waitFor(async () => {
      await expect(
        canvas.getByRole('link', { name: 'Parish register' }),
      ).toHaveFocus();
    });
  },
  render: () => <Removals />,
};

// A row removed by something else leaves focus where it is, on nothing too.
export const FocusLeftAlone: Story = {
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'Letter to Anna' });
    link.focus();
    await userEvent.click(canvas.getByRole('button', { name: 'Refresh' }));
    canvas.getByRole('button', { name: 'Refresh' }).blur();
    await waitFor(async () => {
      await expect(link).not.toBeInTheDocument();
    });
    await wait(50);
    await expect(document.body).toHaveFocus();
  },
  render: () => <Removals />,
};

// Cards sit side by side with the image across the top, over the checkbox.
export const Cards: Story = {
  args: {
    initialKeys: ['letter'],
    layout: 'grid',
    maxSelected: 2,
    selectionMode: 'multiple',
  },
  play: async () => {
    const [first, second] = [rowAt(0), rowAt(1)].map((row) =>
      row.getBoundingClientRect(),
    );
    await expect(second?.top).toBe(first?.top);
    await expect(second?.left).toBeGreaterThan(first?.right ?? Infinity);
    const media = part('item-media').getBoundingClientRect();
    const checkbox = part('item-list-checkbox').getBoundingClientRect();
    await expect(media.bottom).toBeLessThanOrEqual(checkbox.top);
    await expect(media.width).toBeGreaterThan(200);
  },
};

export const CardsOnPhone: Story = {
  args: { layout: 'grid' },
  globals: phoneViewport,
};

export const Strings: Story = {
  args: { initialKeys: ['letter'], maxSelected: 1, selectionMode: 'multiple' },
  play: () => shows(['itemList.countLabel 1 1 itemList.limitLabel 1']),
  render: (args) => (
    <StringsProvider strings={names}>
      <Sources {...args} />
    </StringsProvider>
  ),
};

// A selected row keeps a border of its own in forced colors.
export const ForcedColors: Story = {
  args: { initialKeys: ['letter'], selectionMode: 'multiple' },
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async () => {
    await expect(getComputedStyle(rowAt(1)).borderTopColor).not.toBe(
      getComputedStyle(rowAt(0)).borderTopColor,
    );
  },
  tags: ['forced-colors'],
};
