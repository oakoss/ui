import { Avatar, AvatarFallback } from '@oakoss/ui/components/ui/data/avatar';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import { expect, screen, within } from 'storybook/test';

import { phoneViewport } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import { settled } from '../overlays/overlay-test';
import { openedList, OpenList } from './combobox-test';

const longWord =
  'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamte';

const people = [
  { id: 'ada', initials: 'AL', lived: '1815–1852 · London', name: 'Ada' },
  { id: 'long', initials: 'DB', lived: longWord, name: longWord },
];

function Initials({ children }: { children: string }) {
  return (
    <Avatar size="sm">
      <AvatarFallback>{children}</AvatarFallback>
    </Avatar>
  );
}

const meta = preview.meta({ title: 'Inputs/Option media' });

// The media sits before the name and description, hidden from screen readers,
// and a long word breaks, so the panel stays inside the page.
async function checkRows(rows: HTMLElement[], list: HTMLElement) {
  const panel = list.closest<HTMLElement>('[data-slot$=-content]');
  if (!panel) throw new Error('No panel');
  await settled(panel);
  await expect(rows).toHaveLength(2);
  for (const row of rows) {
    const media = row.querySelector('[data-slot$=item-media]');
    const label = row.querySelector('[slot=label]');
    const description = row.querySelector('[slot=description]');
    if (!media || !label || !description) throw new Error('Missing a part');
    await expect(media).toHaveAttribute('aria-hidden', 'true');
    const start = media.getBoundingClientRect().right;
    await expect(label.getBoundingClientRect().left).toBeGreaterThan(start);
    await expect(description.getBoundingClientRect().left).toBe(
      label.getBoundingClientRect().left,
    );
  }
  await expect(list.scrollWidth).toBe(list.clientWidth);
  // It opens scaled down.
  for (const animation of panel.getAnimations()) animation.finish();
  const { right } = panel.getBoundingClientRect();
  await expect(right).toBeLessThanOrEqual(innerWidth - 12);
}

export const InCombobox = meta.story({
  globals: phoneViewport,
  parameters: { docsFrame: true },
  play: async () => {
    const { list } = await openedList();
    await checkRows(within(list).getAllByRole('option'), list);
  },
  render: () => (
    <Combobox end={<OpenList />} label="Person">
      {people.map(({ id, initials, lived, name }) => (
        <ComboboxItem
          description={lived}
          id={id}
          key={id}
          media={<Initials>{initials}</Initials>}
        >
          {name}
        </ComboboxItem>
      ))}
    </Combobox>
  ),
});

// The trigger shows the chosen name alone.
export const InSelect = meta.story({
  globals: phoneViewport,
  parameters: { docsFrame: true },
  play: async () => {
    const list = await screen.findByRole('listbox');
    await checkRows(within(list).getAllByRole('option'), list);
    const value = document.querySelector('[data-slot=select-value]');
    await expect(value).toHaveTextContent('Ada');
    await expect(
      value?.querySelector('[data-slot=select-item-media]'),
    ).not.toBeVisible();
  },
  render: () => (
    <Select defaultOpen defaultValue="ada" label="Person">
      {people.map(({ id, initials, lived, name }) => (
        <SelectItem
          description={lived}
          id={id}
          key={id}
          media={<Initials>{initials}</Initials>}
        >
          {name}
        </SelectItem>
      ))}
    </Select>
  ),
});

export const InMenu = meta.story({
  globals: phoneViewport,
  parameters: { docsFrame: true },
  play: async () => {
    const menu = await screen.findByRole('menu');
    await checkRows(within(menu).getAllByRole('menuitemradio'), menu);
  },
  render: () => (
    <DropdownMenuTrigger defaultOpen>
      <Button>Tree</Button>
      <DropdownMenu
        defaultSelectedKeys={['ada']}
        disallowEmptySelection
        selectionMode="single"
      >
        {people.map(({ id, initials, lived, name }) => (
          <DropdownMenuItem
            description={lived}
            id={id}
            key={id}
            media={<Initials>{initials}</Initials>}
          >
            {name}
          </DropdownMenuItem>
        ))}
      </DropdownMenu>
    </DropdownMenuTrigger>
  ),
});
