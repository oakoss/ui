import * as Icon from '@oakoss/ui/components/icons';
import { StringsProvider } from '@oakoss/ui/components/strings-provider';
import {
  NavigationTree,
  NavigationTreeItem,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import { Sidebar } from '@oakoss/ui/components/ui/navigation/sidebar';
import {
  SidebarGroup,
  SidebarGroupContent,
} from '@oakoss/ui/components/ui/navigation/sidebar-group';
import { SidebarContent } from '@oakoss/ui/components/ui/navigation/sidebar-layout';
import { SidebarProvider } from '@oakoss/ui/components/ui/navigation/sidebar-provider';
import { I18nProvider } from 'react-aria-components';
import { expect, type screen } from 'storybook/test';

import { tokenColor } from '#/helpers/color';
import { part } from '#/helpers/parts';
import { phoneViewport } from '#/helpers/viewport';

import preview from '../../.storybook/preview';
import { names } from '../foundations/strings-names';
import { Archives, PlaceMenu } from './navigation-tree-demo';

const meta = preview.meta({
  component: Archives,
  title: 'Navigation/Navigation tree',
});

function rowOf(canvas: { getByRole: typeof screen.getByRole }, name: string) {
  return canvas.getByRole('row', { name });
}

export const Default = meta.story({
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'Davidson County' });
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(link).toHaveAttribute(
      'href',
      '#/tennessee/marriages/davidson',
    );
    const row = rowOf(canvas, 'Davidson County');
    await expect(row).toHaveAttribute('aria-level', '3');
    await expect(part('navigation-tree-marker', row)).toHaveAttribute(
      'data-marker',
      'current',
    );
    // What sits beside the label describes its link, and doesn't rename it.
    await expect(
      canvas.getByRole('link', { name: 'Tennessee State Library' }),
    ).toHaveAccessibleDescription('3');
    await expect(
      canvas.getByRole('link', { name: 'Census' }),
    ).toHaveAccessibleDescription('1840 to 1910');
    // A label with nowhere to go isn't a link, nor a second Tab stop.
    const papers = rowOf(canvas, 'Family papers');
    await expect(papers.querySelector('[role=link], a')).toBeNull();
  },
});

export const States = meta.story({
  render: () => (
    <NavigationTree
      aria-label="Papers"
      className="max-w-72"
      defaultExpandedKeys={['loading', 'failed', 'stuck', 'empty']}
      selectedRoute="#/hidden"
    >
      <NavigationTreeItem
        count={12}
        end={<PlaceMenu label="Letters" />}
        href="#/letters"
        id="letters"
        label="Letters"
        media={<Icon.File />}
      />
      <NavigationTreeItem href="#/closed" id="closed" label="Holds this page">
        <NavigationTreeItem href="#/hidden" id="hidden" label="This page" />
      </NavigationTreeItem>
      <NavigationTreeItem id="loading" label="Loading" loadingState="loading" />
      <NavigationTreeItem
        id="failed"
        label="Failed"
        loadingState="error"
        onRetry={() => undefined}
      />
      <NavigationTreeItem
        id="stuck"
        label="Failed for good"
        loadingState="error"
      />
      <NavigationTreeItem id="empty" isEmpty label="Empty" />
      <NavigationTreeItem
        href="#/sealed"
        id="sealed"
        isDisabled
        label="Sealed until 2040"
      />
    </NavigationTree>
  ),
});

function Level({ level }: { level: number }) {
  return (
    <NavigationTreeItem
      count={level}
      end={<PlaceMenu label={`level ${String(level)}`} />}
      href={`#/${String(level)}`}
      id={level}
      label={`Level ${String(level)} of the records of one county`}
    >
      {level === 8 ? null : <Level level={level + 1} />}
    </NavigationTreeItem>
  );
}

export const LongLabels = meta.story({
  globals: phoneViewport,
  play: async ({ canvas, canvasElement }) => {
    const row = rowOf(canvas, 'Level 8 of the records of one county');
    const end = part('navigation-tree-end', row).getBoundingClientRect();
    const { right } = canvasElement.getBoundingClientRect();
    await expect(end.right).toBeLessThanOrEqual(right);
    await expect(
      canvasElement.scrollWidth - canvasElement.clientWidth,
    ).toBeLessThanOrEqual(0);
  },
  render: () => (
    <NavigationTree
      aria-label="Deep"
      defaultExpandedKeys={[1, 2, 3, 4, 5, 6, 7]}
      selectedRoute="#/8"
    >
      <Level level={1} />
    </NavigationTree>
  ),
});

export const InSidebar = meta.story({
  play: async ({ canvas }) => {
    await expect(
      getComputedStyle(rowOf(canvas, 'Davidson County')).backgroundColor,
    ).toBe(tokenColor('--color-sidebar-accent'));
  },
  render: () => (
    <SidebarProvider persistKey={false}>
      <Sidebar aria-label="Records">
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <Archives />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>
  ),
});

export const RightToLeft = meta.story({
  play: async ({ canvas }) => {
    const row = rowOf(canvas, 'Davidson County');
    const marker = part('navigation-tree-marker', row).getBoundingClientRect();
    await expect(marker.right).toBeCloseTo(
      row.getBoundingClientRect().right,
      0,
    );
  },
  render: () => (
    <I18nProvider locale="ar-EG">
      <div dir="rtl">
        <Archives />
      </div>
    </I18nProvider>
  ),
});

export const ForcedColors = meta.story({
  render: () => <Archives />,
  tags: ['forced-colors'],
});

export const Strings = meta.story({
  play: async ({ canvas, canvasElement }) => {
    const { emptyLabel, errorLabel, loadingLabel, retryLabel } =
      names.navigationTree;
    await expect(
      canvas.getByRole('progressbar', { name: loadingLabel }),
    ).toBeVisible();
    await expect(canvas.getByRole('row', { name: errorLabel })).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: retryLabel }),
    ).toBeVisible();
    await expect(canvas.getByRole('row', { name: 'None yet' })).toBeVisible();
    await expect(canvasElement).not.toHaveTextContent(emptyLabel);
  },
  render: () => (
    <StringsProvider strings={names}>
      <NavigationTree
        aria-label="Papers"
        defaultExpandedKeys={['loading', 'failed', 'empty']}
        messages={{ emptyLabel: 'None yet' }}
      >
        <NavigationTreeItem id="loading" label="A" loadingState="loading" />
        <NavigationTreeItem
          id="failed"
          label="B"
          loadingState="error"
          onRetry={() => undefined}
        />
        <NavigationTreeItem id="empty" isEmpty label="C" />
      </NavigationTree>
    </StringsProvider>
  ),
});
