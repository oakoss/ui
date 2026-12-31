import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  NavigationTree,
  NavigationTreeItem,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import {
  Sheet,
  SheetTitle,
  SheetTrigger,
} from '@oakoss/ui/components/ui/overlays/sheet';
import { type ComponentProps, useEffect, useState } from 'react';
import {
  Collection,
  I18nProvider,
  type Key,
  ListLayout,
  Virtualizer,
} from 'react-aria-components';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import {
  announced,
  clearAnnouncer,
  nextFrame,
  wait,
} from '#/helpers/announcer';
import { part } from '#/helpers/parts';
import { clickReal } from '#/helpers/pointer';

import preview from '../../.storybook/preview';
import {
  Archives,
  archives,
  LoadsOnOpen,
  PlaceItem,
  PlaceMenu,
} from './navigation-tree-demo';

const meta = preview.meta({
  beforeEach: clearAnnouncer,
  component: Archives,
  title: 'Navigation/Navigation tree behavior',
});

const row = (name: string) => screen.getByRole('row', { name });
const link = (name: string) => screen.getByRole('link', { name });

async function press(keys: string, focused: string) {
  await userEvent.keyboard(keys);
  await waitFor(() => expect(link(focused)).toHaveFocus());
}

// React Aria stops every key but Tab and the arrows on a link.
export const KeysFromLink = meta.story({
  play: async () => {
    await userEvent.tab();
    await waitFor(() => expect(link('Davidson County')).toHaveFocus());
    await press('{Home}', 'Tennessee State Library');
    await press('{End}', 'Parish registers');
    await press('ce', 'Census');
    // An open item's first child, though React Aria's Right does nothing.
    await press('{Home}{ArrowRight}', 'Marriage records');
    await press('{ArrowRight}', 'Davidson County');
    await press('{ArrowLeft}', 'Marriage records');
    await press('{ArrowLeft}', 'Marriage records');
    await expect(row('Marriage records')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  },
});

export const RightToLeftKeys = meta.story({
  play: async () => {
    await userEvent.tab();
    await press('{Home}{ArrowLeft}', 'Marriage records');
    await press('{ArrowRight}', 'Marriage records');
    await expect(row('Marriage records')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  },
  render: () => (
    <I18nProvider locale="ar-EG">
      <Archives />
    </I18nProvider>
  ),
});

export const EscapeClosesSheet = meta.story({
  play: async () => {
    for (const start of ['link', 'button'] as const) {
      await userEvent.click(screen.getByRole('button', { name: 'Records' }));
      await screen.findByRole('dialog');
      const control =
        start === 'link'
          ? link('Letters')
          : screen.getByRole('button', { name: 'Options for Letters' });
      control.focus();
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
  },
  render: () => (
    <SheetTrigger>
      <Button>Records</Button>
      <Sheet>
        <SheetTitle>Records</SheetTitle>
        <NavigationTree aria-label="Papers">
          <NavigationTreeItem
            end={<PlaceMenu label="Letters" />}
            href="#/letters"
            id="letters"
            label="Letters"
          />
        </NavigationTree>
      </Sheet>
    </SheetTrigger>
  ),
});

const followLink = fn();
const leavePage = fn();

// React Aria opens a row's href with a link of its own, made for that press,
// when it misses ours. That loads a new page.
function catchPageLoad(event: MouseEvent) {
  const { target } = event;
  if (
    !(target instanceof HTMLAnchorElement) ||
    target.dataset.slot === 'navigation-tree-link'
  ) {
    return;
  }

  event.preventDefault();
  leavePage();
}

// An app router's own link.
function RouterLink({
  children,
  href,
  onClick,
  ...props
}: ComponentProps<'a'>) {
  return (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
        followLink();
      }}
    >
      {children}
    </a>
  );
}

// A press anywhere on the row but its controls goes through the app's link.
export const RowFollowsRouterLink = meta.story({
  beforeEach: () => {
    addEventListener('click', catchPageLoad, true);
    return () => {
      removeEventListener('click', catchPageLoad, true);
    };
  },
  play: async () => {
    followLink.mockClear();
    leavePage.mockClear();
    await clickReal(part('navigation-tree-count'));
    await expect(leavePage).not.toHaveBeenCalled();
    await expect(followLink).toHaveBeenCalledTimes(1);
    await clickReal(screen.getByRole('button', { name: /Expand/u }));
    await expect(row('Letters')).toHaveAttribute('aria-expanded', 'true');
    await clickReal(
      screen.getByRole('button', { name: 'Options for Letters' }),
    );
    await screen.findByRole('menu');
    await expect(followLink).toHaveBeenCalledTimes(1);
  },
  render: () => (
    <NavigationTree aria-label="Papers" className="max-w-72">
      <NavigationTreeItem
        count={12}
        end={<PlaceMenu label="Letters" />}
        href="#/letters"
        id="letters"
        label="Letters"
        render={(props) =>
          'href' in props ? <RouterLink {...props} /> : <span {...props} />
        }
      >
        <NavigationTreeItem href="#/anna" id="anna" label="Letter to Anna" />
      </NavigationTreeItem>
    </NavigationTree>
  ),
});

// Without a link the whole row opens and closes.
export const FolderToggles = meta.story({
  play: async () => {
    await userEvent.click(screen.getByText('Family papers'));
    await expect(row('Family papers')).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Enter}');
    await expect(row('Family papers')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  },
});

const load = fn();

export const RetryKeepsPlace = meta.story({
  play: async () => {
    load.mockClear();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    const retry = await screen.findByRole('button', { name: 'Try again' });
    await waitFor(() => expect(announced()).toContain('Couldn’t load.'));
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(retry).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await expect(retry).toHaveAttribute('data-pending', 'true');
    await expect(retry).toHaveFocus();
    // Where the words were, not centered over them, away from the message.
    const spinner = part('loader', retry).querySelector('svg');
    const { left } = retry.getBoundingClientRect();
    await expect(spinner?.getBoundingClientRect().left).toBeLessThan(left + 3);
    // The first letter takes the place of the row that said it failed.
    await waitFor(() => expect(link('Letter to Anna')).toHaveFocus());
    await press('{ArrowDown}', 'Letter to Ruth');
    await expect(load).toHaveBeenCalledTimes(2);
  },
  render: () => (
    <LoadsOnOpen
      onLoad={() => {
        load();
      }}
    />
  ),
});

export const SaysEmpty = meta.story({
  play: async () => {
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    await screen.findByRole('button', { name: 'Try again' });
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(row('Nothing here yet.')).toHaveFocus());
    await waitFor(() => expect(announced()).toContain('Nothing here yet.'));
    // Opening it again says nothing new.
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowRight}');
    await expect(row('Nothing here yet.')).toBeVisible();
    await wait(200);
    await expect(
      announced().filter((message) => message === 'Nothing here yet.'),
    ).toHaveLength(1);
  },
  render: () => <LoadsOnOpen hasLetters={false} />,
});

// Nobody opened it, so nothing is said as the page loads.
export const QuietAtFirst = meta.story({
  play: async () => {
    await expect(row('Couldn’t load.')).toBeVisible();
    await nextFrame();
    await expect(document.querySelector('[data-slot^=announcer-]')).toBeNull();
  },
  render: () => (
    <NavigationTree aria-label="Papers" defaultExpandedKeys={['letters']}>
      <NavigationTreeItem id="letters" label="Letters" loadingState="error" />
    </NavigationTree>
  ),
});

// Removes a page as another tab or person would, with focus left where it is.
const removed = new EventTarget();

function Removable() {
  const [ids, setIds] = useState(['a', 'b', 'c', 'd']);
  const remove = (id: string) => {
    setIds((all) => all.filter((each) => each !== id));
  };
  useEffect(() => {
    const listen = (event: Event) => {
      if (event instanceof CustomEvent) remove(String(event.detail));
    };
    removed.addEventListener('remove', listen);
    return () => {
      removed.removeEventListener('remove', listen);
    };
  }, []);
  return (
    <div className="flex flex-col gap-4">
      <NavigationTree aria-label="Pages" defaultExpandedKeys={['folder']}>
        <NavigationTreeItem href="#/folder" id="folder" label="Folder">
          {ids.map((id) => (
            <NavigationTreeItem
              href={`#/${id}`}
              id={id}
              key={id}
              label={`Page ${id}`}
            />
          ))}
        </NavigationTreeItem>
        <NavigationTreeItem href="#/after" id="after" label="After" />
      </NavigationTree>
      <Button
        onPress={() => {
          remove('d');
        }}
      >
        Remove page d
      </Button>
    </div>
  );
}

export const FocusAfterRemoval = meta.story({
  play: async () => {
    await userEvent.tab();
    await press('{ArrowDown}{ArrowDown}', 'Page b');
    for (const [id, next] of [
      ['b', 'Page c'],
      ['c', 'Page d'],
      ['d', 'Page a'],
      ['a', 'Folder'],
    ] as const) {
      removed.dispatchEvent(new CustomEvent('remove', { detail: id }));
      await waitFor(() => expect(link(next)).toHaveFocus());
    }
  },
  render: () => <Removable />,
});

// A row removed from elsewhere takes no focus.
export const RemovalLeavesFocus = meta.story({
  play: async () => {
    await userEvent.tab();
    await press('{End}{ArrowUp}', 'Page d');
    const button = screen.getByRole('button', { name: 'Remove page d' });
    await userEvent.click(button);
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Page d' })).toBeNull(),
    );
    await nextFrame();
    await expect(button).toHaveFocus();
  },
  render: () => <Removable />,
});

// Nor once focus has left the tree for nowhere, as a click on the page does.
export const RemovalAfterLeaving = meta.story({
  play: async () => {
    await userEvent.tab();
    await press('{End}{ArrowUp}', 'Page d');
    link('Page d').blur();
    removed.dispatchEvent(new CustomEvent('remove', { detail: 'd' }));
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Page d' })).toBeNull(),
    );
    await nextFrame();
    await expect(document.body).toHaveFocus();
  },
  render: () => <Removable />,
});

// Focus has moved by the time the row is gone, so a click right after it isn't
// undone.
export const RemovalIsAtOnce = meta.story({
  play: async () => {
    const button = screen.getByRole('button', { name: 'Remove page d' });
    await userEvent.tab();
    await press('{ArrowDown}', 'Page a');
    const gone = new Promise<Element | null>((resolve) => {
      new MutationObserver((_, observer) => {
        if (screen.queryByRole('link', { name: 'Page a' })) return;
        observer.disconnect();
        resolve(document.activeElement);
        button.focus();
      }).observe(screen.getByRole('treegrid'), {
        childList: true,
        subtree: true,
      });
    });
    removed.dispatchEvent(new CustomEvent('remove', { detail: 'a' }));
    await expect(await gone).toBe(link('Page b'));
    await wait(100);
    await expect(button).toHaveFocus();
  },
  render: () => <Removable />,
});

const changeExpanded = fn();

async function opensOnce() {
  changeExpanded.mockClear();
  await userEvent.click(
    screen.getByRole('button', { name: 'Go to Shelby County' }),
  );
  await waitFor(() =>
    expect(link('Shelby County')).toHaveAttribute('aria-current', 'page'),
  );
  await expect(changeExpanded).toHaveBeenCalledTimes(1);
  await userEvent.tab({ shift: true });
  await waitFor(() => expect(link('Shelby County')).toHaveFocus());
  // Closing its parent is the user's choice, so it stays closed, marked as
  // holding the current page.
  await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
  await nextFrame();
  await expect(row('Marriage records')).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await expect(
    part('navigation-tree-marker', row('Marriage records')),
  ).toHaveAttribute('data-marker', 'ancestor');
}

function Routed({ isControlled }: { isControlled: boolean }) {
  const [route, setRoute] = useState('#/parish');
  const [keys, setKeys] = useState<Iterable<Key>>([]);
  return (
    <div className="flex flex-col gap-4">
      <Archives
        {...(isControlled
          ? { expandedKeys: keys }
          : { defaultExpandedKeys: [] })}
        onExpandedChange={(next) => {
          setKeys(next);
          changeExpanded([...next]);
        }}
        selectedRoute={route}
      />
      <Button
        onPress={() => {
          setRoute('#/tennessee/marriages/shelby');
        }}
      >
        Go to Shelby County
      </Button>
    </div>
  );
}

export const OpensToRoute = meta.story({
  play: opensOnce,
  render: () => <Routed isControlled={false} />,
});

export const OpensToRouteControlled = meta.story({
  play: opensOnce,
  render: () => <Routed isControlled />,
});

const many = Array.from({ length: 100 }, (_, box) => ({
  href: `#/${String(box)}`,
  id: `box-${String(box)}`,
  items: Array.from({ length: 99 }, (__, page) => ({
    href: `#/${String(box)}/${String(page)}`,
    id: `page-${String(box)}-${String(page)}`,
    // Some wrap, more of them in later boxes, so no estimate is exact.
    label:
      page % 4 === 3 || (box > 50 && page > 60 && page < 90)
        ? `Box ${String(box)}, page ${String(page)}, signed by both witnesses, the clerk and the minister of the parish`
        : `Box ${String(box)}, page ${String(page)}`,
  })),
  label: `Box ${String(box)} of the marriage records of Davidson County`,
}));

async function isInView(name: string) {
  await waitFor(
    async () => {
      const box = screen.getByRole('treegrid').getBoundingClientRect();
      const { bottom, top } = row(name).getBoundingClientRect();
      await expect(top).toBeGreaterThanOrEqual(box.top);
      await expect(bottom).toBeLessThanOrEqual(box.bottom);
    },
    { timeout: 3000 },
  );
}

const farRoutes = [
  ['#/99/98', 'Box 99, page 98'],
  ['#/3/2', 'Box 3, page 2'],
  ['#/99/49', 'Box 99, page 49'],
  ['#/70/2', 'Box 70, page 2'],
  ['#/98/98', 'Box 98, page 98'],
  ['#/80/30', 'Box 80, page 30'],
  ['#/0/98', 'Box 0, page 98'],
] as const;

function FarRoutes() {
  const [route, setRoute] = useState<null | string>(null);
  return (
    <div className="flex flex-col gap-4">
      <Virtualizer layout={ListLayout} layoutOptions={{ estimatedRowSize: 32 }}>
        <NavigationTree
          aria-label="Boxes"
          className="block h-96 max-w-72 overflow-y-auto scroll-smooth"
          items={many}
          selectedRoute={route}
        >
          {(place) => <PlaceItem place={place} />}
        </NavigationTree>
      </Virtualizer>
      {farRoutes.map(([to, name]) => (
        <Button
          key={to}
          onPress={() => {
            setRoute(to);
          }}
        >
          {`Go to ${name}`}
        </Button>
      ))}
    </div>
  );
}

// Far from each other, in closed boxes and open ones, and at once even where
// an app scrolls smoothly.
export const FarRoutesInView = meta.story({
  play: async () => {
    for (const [, name] of farRoutes) {
      await userEvent.click(
        screen.getByRole('button', { name: `Go to ${name}` }),
      );
      await isInView(name);
      await wait(300);
      await isInView(name);
    }
  },
  render: () => <FarRoutes />,
});

// 10,000 rows, of which only those in view are in the page.
export const LargeList = meta.story({
  play: async () => {
    await isInView('Box 50, page 5');
    await expect(screen.getAllByRole('row').length).toBeLessThan(100);
    await userEvent.tab();
    await waitFor(() => expect(link('Box 50, page 5')).toHaveFocus());
    await press('{ArrowDown}', 'Box 50, page 6');
    await press('{Home}', many[0]?.label ?? '');
  },
  render: () => (
    <Virtualizer layout={ListLayout} layoutOptions={{ estimatedRowSize: 32 }}>
      <NavigationTree
        aria-label="Boxes"
        className="block h-96 max-w-72 overflow-y-auto"
        defaultExpandedKeys={many.map(({ id }) => id)}
        selectedRoute="#/50/5"
      >
        <Collection items={many}>
          {(place) => <PlaceItem place={place} />}
        </Collection>
      </NavigationTree>
    </Virtualizer>
  ),
});

export const NoRoute = meta.story({
  play: async () => {
    await expect(document.querySelector('[data-current]')).toBeNull();
    await userEvent.tab();
    await waitFor(() => expect(link(archives[0]?.label ?? '')).toHaveFocus());
  },
  render: () => <Archives selectedRoute={null} />,
});
