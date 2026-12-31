import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import {
  NavigationTree,
  NavigationTreeItem,
  type NavigationTreeItemProps,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import {
  PopoverContent,
  PopoverTrigger,
} from '@oakoss/ui/components/ui/overlays/popover';
import { type ComponentProps, useState } from 'react';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import {
  announced,
  clearAnnouncer,
  nextFrame,
  wait,
} from '#/helpers/announcer';
import { clickReal } from '#/helpers/pointer';

import preview from '../../.storybook/preview';

const meta = preview.meta({
  beforeEach: clearAnnouncer,
  component: NavigationTree,
  title: 'Navigation/Navigation tree focus',
});

const row = (name: string) => screen.getByRole('row', { name });
const link = (name: string) => screen.getByRole('link', { name });
const button = (name: string) => screen.getByRole('button', { name });

async function press(keys: string, focused: string) {
  await userEvent.keyboard(keys);
  await waitFor(() => expect(link(focused)).toHaveFocus());
}

// React sends a popover's keys to the row it opened from too.
export const PopoverKeepsItsKeys = meta.story({
  play: async () => {
    await userEvent.click(button('Rename Letters'));
    const field = await screen.findByRole<HTMLInputElement>('textbox');
    field.focus();
    field.setSelectionRange(0, 0);
    await userEvent.keyboard('{ArrowRight}');
    await expect(field.selectionStart).toBe(1);
    // Typed on a row, it would jump to one.
    await userEvent.keyboard('l');
    await expect(field).toHaveValue('Lletters');
    await expect(field).toHaveFocus();
  },
  render: () => (
    <NavigationTree aria-label="Papers" defaultExpandedKeys={['letters']}>
      <NavigationTreeItem
        end={
          <PopoverTrigger>
            <Button aria-label="Rename Letters" size="sm" variant="ghost">
              Rename
            </Button>
            <PopoverContent aria-label="Rename">
              <TextField defaultValue="Letters" label="Name" />
            </PopoverContent>
          </PopoverTrigger>
        }
        href="#/letters"
        id="letters"
        label="Letters"
      >
        <NavigationTreeItem href="#/anna" id="anna" label="Letter to Anna" />
      </NavigationTreeItem>
    </NavigationTree>
  ),
});

export const ControlKeepsItsKeys = meta.story({
  play: async () => {
    await userEvent.tab();
    await userEvent.tab();
    await expect(button('Share Letters')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{End}');
    await nextFrame();
    await expect(button('Share Letters')).toHaveFocus();
  },
  render: () => (
    <NavigationTree aria-label="Papers" defaultExpandedKeys={['letters']}>
      <NavigationTreeItem
        end={
          <Button aria-label="Share Letters" size="sm" variant="ghost">
            Share
          </Button>
        }
        href="#/letters"
        id="letters"
        label="Letters"
      >
        <NavigationTreeItem href="#/anna" id="anna" label="Letter to Anna" />
      </NavigationTreeItem>
      <NavigationTreeItem href="#/photos" id="photos" label="Photographs" />
    </NavigationTree>
  ),
});

const openPage = fn();

function PageLink({ children, href, ...props }: ComponentProps<'a'>) {
  return (
    <a
      {...props}
      href={href}
      onClickCapture={(event) => {
        event.preventDefault();
        openPage();
      }}
    >
      {children}
    </a>
  );
}

export const DisabledRows = meta.story({
  play: async () => {
    openPage.mockClear();
    await clickReal(row('Sealed'));
    await expect(openPage).not.toHaveBeenCalled();
    // Right and typing pass over it, to the next one.
    await userEvent.tab();
    await press('{ArrowRight}', 'Marked');
    await press('{Home}ma', 'Marked');
  },
  render: () => (
    <NavigationTree aria-label="Papers" defaultExpandedKeys={['letters']}>
      <NavigationTreeItem href="#/letters" id="letters" label="Letters">
        <NavigationTreeItem
          href="#/sealed"
          id="sealed"
          isDisabled
          label="Sealed"
          render={(props) =>
            'href' in props ? <PageLink {...props} /> : <span {...props} />
          }
        />
        <NavigationTreeItem
          href="#/marked"
          id="marked"
          label={<em>Marked</em>}
          textValue="Marked"
        />
      </NavigationTreeItem>
    </NavigationTree>
  ),
});

async function choose(menu: string, item: string, focused: string) {
  button(`Options for ${menu}`).focus();
  await userEvent.keyboard('{Enter}');
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  await waitFor(() => expect(link(focused)).toHaveFocus());
}

function Deletable() {
  const [ids, setIds] = useState(['anna', 'sealed', 'ruth', 'clara']);
  const [hasFolder, setHasFolder] = useState(true);
  return (
    <NavigationTree aria-label="Papers" defaultExpandedKeys={['letters']}>
      {hasFolder ? (
        <NavigationTreeItem href="#/letters" id="letters" label="Letters">
          {ids.map((id) => (
            <NavigationTreeItem
              end={
                <DropdownMenuTrigger>
                  <Button aria-label={`Options for ${id}`} size="sm">
                    Options
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuItem
                      onAction={() => {
                        setIds((all) => all.filter((each) => each !== id));
                      }}
                    >
                      Delete
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onAction={() => {
                        setHasFolder(false);
                      }}
                    >
                      Delete folder
                    </DropdownMenuItem>
                  </DropdownMenu>
                </DropdownMenuTrigger>
              }
              href={`#/${id}`}
              id={id}
              isDisabled={id === 'sealed'}
              key={id}
              label={id}
            />
          ))}
        </NavigationTreeItem>
      ) : null}
      <NavigationTreeItem href="#/photos" id="photos" label="Photographs" />
      <NavigationTreeItem
        href="#/parish"
        id="parish"
        label="Parish registers"
      />
    </NavigationTree>
  );
}

// The menu goes with its row, so focus has nowhere of its own to return to.
export const DeletedFromItsMenu = meta.story({
  play: async () => {
    await userEvent.tab();
    await press('{ArrowDown}', 'anna');
    await choose('anna', 'Delete', 'ruth');
    // A folder that goes takes the row inside it along.
    await choose('ruth', 'Delete folder', 'Photographs');
  },
  render: () => <Deletable />,
});

function Routes({ canOpen = true }: { canOpen?: boolean }) {
  const [route, setRoute] = useState<null | string>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <NavigationTree
        aria-label="Papers"
        {...(canOpen ? {} : { expandedKeys: [] })}
        selectedRoute={route}
      >
        <NavigationTreeItem href="#/letters" id="letters" label="Letters">
          <NavigationTreeItem href="#/anna" id="anna" label="Anna" />
          {hasLoaded ? (
            <NavigationTreeItem href="#/late" id="late" label="Late" />
          ) : null}
        </NavigationTreeItem>
        <NavigationTreeItem href="#/photos" id="photos" label="Photographs" />
      </NavigationTree>
      <div className="flex gap-2">
        {[null, '#/anna', '#/late'].map((to) => (
          <Button
            key={to}
            onPress={() => {
              setRoute(to);
            }}
          >
            {`Go to ${to ?? 'nowhere'}`}
          </Button>
        ))}
        <Button
          onPress={() => {
            setTimeout(() => {
              setHasLoaded(true);
            }, 300);
          }}
        >
          Load
        </Button>
      </div>
    </div>
  );
}

// A visit after leaving the tree opens the way again.
export const OpensOnEachVisit = meta.story({
  play: async () => {
    await userEvent.click(button('Go to #/anna'));
    await waitFor(() => expect(link('Anna')).toBeVisible());
    await userEvent.click(button('Collapse Letters'));
    await expect(screen.queryByRole('link', { name: 'Anna' })).toBeNull();
    await userEvent.click(button('Go to nowhere'));
    await userEvent.click(button('Go to #/anna'));
    await waitFor(() => expect(link('Anna')).toBeVisible());
  },
  render: () => <Routes />,
});

// An app can keep folders closed, and Tab still finds a row that's there.
export const RefusedExpansion = meta.story({
  play: async () => {
    await userEvent.click(button('Go to #/anna'));
    await expect(row('Letters')).toHaveAttribute('aria-expanded', 'false');
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    await waitFor(() => expect(link('Letters')).toHaveFocus());
    await press('{ArrowDown}', 'Photographs');
  },
  render: () => <Routes canOpen={false} />,
});

export const LateRowLeavesFocus = meta.story({
  play: async () => {
    await userEvent.click(button('Go to #/late'));
    await userEvent.click(button('Load'));
    link('Photographs').focus();
    await userEvent.keyboard('{End}');
    await waitFor(() => expect(link('Late')).toBeVisible());
    await wait(100);
    await expect(link('Photographs')).toHaveFocus();
  },
  render: () => <Routes />,
});

type LoadingState = NonNullable<NavigationTreeItemProps['loadingState']>;

// Fails at once, as a request does offline.
function FailsAtOnce() {
  const [loadingState, setLoadingState] = useState<LoadingState>('error');
  const set = (next: LoadingState) => () => {
    setLoadingState(next);
  };
  return (
    <div className="flex flex-col gap-4">
      <NavigationTree aria-label="Papers" defaultExpandedKeys={['letters']}>
        <NavigationTreeItem
          id="letters"
          label="Letters"
          loadingState={loadingState}
          onRetry={() => {
            setLoadingState('loading');
            setTimeout(set('error'), 0);
          }}
        >
          <NavigationTreeItem href="#/anna" id="anna" label="Letter to Anna" />
        </NavigationTreeItem>
      </NavigationTree>
      <div className="flex gap-2">
        <Button onPress={set('idle')}>Loaded</Button>
        <Button onPress={set('loading')}>Refresh</Button>
      </div>
    </div>
  );
}

function failures() {
  return announced().filter((message) => message === 'Couldn’t load.').length;
}

export const SaysEachFailure = meta.story({
  play: async () => {
    // Before the items it already has, where it's seen in a long folder.
    await expect(row('Couldn’t load.').nextElementSibling).toBe(
      row('Letter to Anna'),
    );
    const retry = button('Try again');
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(retry).toHaveFocus());
    for (const count of [1, 2, 3]) {
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(failures()).toBe(count));
    }
    await expect(retry).toHaveFocus();
    // After a load that worked, the next one starts afresh.
    await userEvent.click(button('Loaded'));
    await expect(
      screen.queryByRole('row', { name: 'Couldn’t load.' }),
    ).toBeNull();
    await userEvent.click(button('Refresh'));
    await expect(
      screen.getByRole('progressbar', { name: 'Loading' }),
    ).toBeVisible();
    await expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).toBeNull();
  },
  render: () => <FailsAtOnce />,
});

function SelfRemoving() {
  const [ids, setIds] = useState(['anna', 'ruth', 'clara']);
  const [isPinned, setIsPinned] = useState(true);
  return (
    <div className="flex flex-col gap-4">
      <NavigationTree aria-label="Papers">
        {ids.map((id) => (
          <NavigationTreeItem
            end={
              isPinned && id === 'ruth' ? (
                <Button
                  onPress={() => {
                    setIsPinned(false);
                    setTimeout(() => {
                      setIds((all) => all.filter((each) => each !== id));
                    }, 400);
                  }}
                  size="sm"
                >
                  Unpin
                </Button>
              ) : null
            }
            href={`#/${id}`}
            id={id}
            key={id}
            label={id}
          />
        ))}
      </NavigationTree>
      <TextField label="Note" />
    </div>
  );
}

// The button goes with no blur, and its row later, once the user has moved on.
export const RemovalLeavesTyping = meta.story({
  play: async () => {
    await userEvent.tab();
    await press('{ArrowDown}', 'ruth');
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    const note = screen.getByRole('textbox', { name: 'Note' });
    await userEvent.click(note);
    await userEvent.keyboard('hel');
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'ruth' })).toBeNull(),
    );
    await wait(100);
    await userEvent.keyboard('lo');
    await expect(note).toHaveValue('hello');
    await expect(note).toHaveFocus();
  },
  render: () => <SelfRemoving />,
});

const shortcut = fn();

// Such as the sidebar's Cmd+B.
export const ShortcutsReachTheApp = meta.story({
  play: async () => {
    shortcut.mockClear();
    const listen = ({ ctrlKey, key }: KeyboardEvent) => {
      if (ctrlKey && key === 'b') shortcut();
    };
    addEventListener('keydown', listen);
    await userEvent.tab();
    await userEvent.keyboard('{Control>}b{/Control}');
    removeEventListener('keydown', listen);
    await expect(shortcut).toHaveBeenCalledTimes(1);
  },
  render: () => <Deletable />,
});

function LoadsRoute() {
  const [hasLoaded, setHasLoaded] = useState(false);
  return (
    <NavigationTree
      aria-label="Papers"
      defaultExpandedKeys={['letters']}
      selectedRoute="#/ruth"
    >
      <NavigationTreeItem
        href="#/letters"
        id="letters"
        label="Letters"
        loadingState={hasLoaded ? 'idle' : 'error'}
        onRetry={() => {
          setHasLoaded(true);
        }}
      >
        {hasLoaded
          ? ['anna', 'ruth'].map((id) => (
              <NavigationTreeItem
                href={`#/${id}`}
                id={id}
                key={id}
                label={id}
              />
            ))
          : null}
      </NavigationTreeItem>
    </NavigationTree>
  );
}

// The current page is among what a retry loads, and doesn't take the focus
// that belongs in the retry's place.
export const RetryLoadsRoute = meta.story({
  play: async () => {
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(button('Try again')).toHaveFocus());
    await press('{Enter}', 'anna');
    await wait(100);
    await expect(link('anna')).toHaveFocus();
    await expect(link('ruth')).toHaveAttribute('aria-current', 'page');
  },
  render: () => <LoadsRoute />,
});

function hitAt(element: Element, y: number) {
  const { left, width } = element.getBoundingClientRect();
  return document.elementFromPoint(left + width / 2, y);
}

// Button's own touch area is taller than a row.
export const ControlsKeepToTheirRow = meta.story({
  play: async () => {
    for (const name of ['Options for Letters', 'Try again']) {
      const control = button(name);
      const own = control.closest('[role=row]');
      const { bottom, top } = own?.getBoundingClientRect() ?? {};
      if (top === undefined || bottom === undefined) throw new Error('No row');
      for (const y of [top - 2, bottom + 2]) {
        await expect(own?.contains(hitAt(control, y))).toBe(false);
      }
      for (const y of [top + 2, bottom - 2]) {
        await expect(control.contains(hitAt(control, y))).toBe(true);
      }
    }
    // Nor do two of them side by side reach into each other.
    const first = button('Options for Letters');
    const { height, right, top } = first.getBoundingClientRect();
    await expect(
      first.contains(document.elementFromPoint(right - 1, top + height / 2)),
    ).toBe(true);
  },
  render: () => (
    <NavigationTree
      aria-label="Papers"
      className="max-w-72"
      defaultExpandedKeys={['folder']}
    >
      <NavigationTreeItem href="#/photos" id="photos" label="Photographs" />
      <NavigationTreeItem
        end={
          <>
            <DropdownMenuTrigger>
              <Button
                aria-label="Options for Letters"
                size="icon-sm"
                variant="ghost"
              >
                …
              </Button>
              <DropdownMenu>
                <DropdownMenuItem>Rename</DropdownMenuItem>
              </DropdownMenu>
            </DropdownMenuTrigger>
            <Button aria-label="Share Letters" size="icon-sm" variant="ghost">
              +
            </Button>
          </>
        }
        href="#/letters"
        id="letters"
        label="Letters"
      />
      <NavigationTreeItem
        href="#/folder"
        id="folder"
        label="A folder with a name as wide as the button"
        loadingState="error"
        onRetry={() => undefined}
      />
      <NavigationTreeItem
        href="#/parish"
        id="parish"
        label="Parish registers"
      />
    </NavigationTree>
  ),
});
