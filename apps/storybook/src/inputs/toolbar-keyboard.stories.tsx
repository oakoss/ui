import * as Icon from '@oakoss/ui/components/icons';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import {
  SelectContent,
  SelectItem,
  SelectRoot,
  SelectTrigger,
  SelectValue,
} from '@oakoss/ui/components/ui/inputs/select';
import { Toolbar } from '@oakoss/ui/components/ui/inputs/toolbar';
import {
  Dialog,
  DialogTitle,
  DialogTrigger,
} from '@oakoss/ui/components/ui/overlays/dialog';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import {
  Popover,
  PopoverTrigger,
} from '@oakoss/ui/components/ui/overlays/popover';
import {
  Tooltip,
  TooltipTrigger,
} from '@oakoss/ui/components/ui/overlays/tooltip';
import { Activity, useState } from 'react';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import { keyReal, tabReal } from '#/helpers/keyboard';
import { part } from '#/helpers/parts';

import preview from '../../.storybook/preview';

const names = ['One', 'Two', 'Three'];

const meta = preview.meta({
  args: { 'aria-label': 'Image' },
  component: Toolbar,
  render: (args) => (
    <Between>
      <Toolbar {...args}>
        {names.map((name) => (
          <Button key={name}>{name}</Button>
        ))}
      </Toolbar>
    </Between>
  ),
  title: 'Inputs/Toolbar/Keyboard',
});

function Between({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <Button>Before</Button>
      {children}
      <Button>After</Button>
    </div>
  );
}

// Focus is awaited so a story fails with the element that has it.
async function expectFocus(name: string) {
  await waitFor(() =>
    expect(
      document.activeElement?.getAttribute('aria-label') ??
        document.activeElement?.textContent,
    ).toBe(name),
  );
}

async function press(keys: string, name: string) {
  await userEvent.keyboard(keys);
  await expectFocus(name);
}

async function tab(name: string, isBackward = false) {
  await userEvent.tab({ shift: isBackward });
  await expectFocus(name);
}

// Real Tab presses, since the browser decides where they go.
async function tabTo(name: string, isBackward = false) {
  await tabReal({ shift: isBackward });
  await expectFocus(name);
}

// Tab stops on the toolbar once and comes back to the control it left.
export const OneTabStop = meta.story({
  play: async () => {
    await tab('Before');
    await tab('One');
    await press('{ArrowRight}', 'Two');
    await tab('After');
    await tab('Two', true);
    await tab('Before', true);
    await tab('Two');
  },
});

export const EndsAndModifiers = meta.story({
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: 'One' }).focus();
    await press('{ArrowLeft}', 'One');
    await press('{End}', 'Three');
    await press('{ArrowRight}', 'Three');
    await press('{Home}', 'One');
    // Alt and an arrow is the browser's Back.
    await press('{Alt>}{ArrowRight}{/Alt}', 'One');
  },
});

// React Aria's own Toolbar moves focus to its last control as Tab leaves,
// which opens that control's tooltip.
export const TabLeavesWithoutADetour = meta.story({
  play: async ({ canvas }) => {
    const seen = new Set<string>();
    const observer = new MutationObserver(() => {
      for (const tip of document.querySelectorAll('[role=tooltip]')) {
        seen.add(tip.textContent);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    canvas.getByRole('button', { name: 'Before' }).focus();
    await tabTo('One');
    await press('{ArrowRight}', 'Two');
    await tabTo('After');
    await tabTo('Two', true);
    await tabTo('Before', true);
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    observer.disconnect();
    await expect([...seen]).toEqual(['One tip', 'Two tip']);
  },
  render: (args) => (
    <Between>
      <Toolbar {...args}>
        {names.map((name) => (
          <TooltipTrigger key={name}>
            <Button>{name}</Button>
            <Tooltip>{`${name} tip`}</Tooltip>
          </TooltipTrigger>
        ))}
      </Toolbar>
    </Between>
  ),
});

type Change = 'add' | 'away' | 'hide' | 'none' | 'remove' | 'short' | 'turn';

const changed: Partial<Record<Change, string[]>> = {
  add: ['Zero', ...names],
  remove: ['One', 'Three'],
  short: ['One', 'Two'],
};

function Changing(args: React.ComponentProps<typeof Toolbar>) {
  const [change, setChange] = useState<Change>('none');
  const shown = changed[change] ?? names;
  return (
    <div className="flex flex-col items-start gap-4">
      {(
        ['add', 'away', 'hide', 'none', 'remove', 'short', 'turn'] as const
      ).map((next) => (
        <Button key={next} onPress={() => setChange(next)}>
          {next}
        </Button>
      ))}
      <div className={change === 'hide' ? '[&_.two]:invisible' : ''}>
        <Activity mode={change === 'away' ? 'hidden' : 'visible'}>
          <Toolbar
            {...args}
            orientation={change === 'turn' ? 'vertical' : 'horizontal'}
          >
            {shown.map((name) => (
              <Button className={name.toLowerCase()} key={name}>
                {name}
              </Button>
            ))}
          </Toolbar>
        </Activity>
      </div>
      <Button>After</Button>
    </div>
  );
}

async function expectStop(name: string) {
  await waitFor(() =>
    expect(
      [...part('toolbar').querySelectorAll('button')]
        .filter((button) => button.tabIndex === 0)
        .map((button) => button.textContent),
    ).toEqual([name]),
  );
}

// The one tab stop stays right as controls come and go: on the control it was
// on while that's there, or else the closest one.
export const ControlsChange = meta.story({
  play: async ({ canvas }) => {
    const change = (name: Change) =>
      userEvent.click(canvas.getByRole('button', { name }));
    const two = canvas.getByRole('button', { name: 'Two' });
    two.focus();
    await change('add');
    await expectStop('Two');
    two.focus();
    await press('{Home}', 'Zero');
    two.focus();
    await change('remove');
    await expectStop('Three');
    await change('none');
    await expectStop('Three');
    await change('short');
    await expectStop('Two');
    await change('none');
    // Hidden from outside the toolbar, which sees nothing change until Tab.
    canvas.getByRole('button', { name: 'Two' }).focus();
    await change('hide');
    canvas.getByRole('button', { name: 'After' }).focus();
    await tabTo('Three', true);
    await press('{ArrowLeft}', 'One');
    await change('turn');
    await expectStop('One');
    canvas.getByRole('button', { name: 'One' }).focus();
    await press('{ArrowDown}', 'Two');
    // Activity keeps the elements but sets the toolbar up again.
    await change('away');
    await change('none');
    await expectStop('One');
    canvas.getByRole('button', { name: 'One' }).focus();
    await press('{ArrowRight}', 'Two');
  },
  render: (args) => <Changing {...args} />,
});

const onSubmit = fn<(event: { preventDefault: () => void }) => void>((event) =>
  event.preventDefault(),
);

// Disables itself while its key is held, as an app's save finishing would.
function Leaving(args: React.ComponentProps<typeof Toolbar>) {
  const [isDisabled, setIsDisabled] = useState(false);
  return (
    <form className="flex flex-col items-start gap-4" onSubmit={onSubmit}>
      <Input aria-label="Note" />
      <Toolbar {...args}>
        <DialogTrigger>
          <Button
            isDisabled={isDisabled}
            onPressStart={() => setIsDisabled(true)}
            type="submit"
          >
            Save
          </Button>
          <Dialog>
            <DialogTitle>Saved</DialogTitle>
          </Dialog>
        </DialogTrigger>
        <Button
          isDisabled
          render={(props) => (
            <button {...props} onClick={onSubmit} type="button" />
          )}
        >
          Custom
        </Button>
        <DropdownMenuTrigger>
          <Button isDisabled>More</Button>
          <DropdownMenu>
            <DropdownMenuItem>Rotate</DropdownMenuItem>
          </DropdownMenu>
        </DropdownMenuTrigger>
      </Toolbar>
    </form>
  );
}

// A disabled Button is as inert as a native one: letting go of a key pressed
// before it was disabled does nothing, and Enter in a field of its form
// doesn't submit past it.
export const DisabledIsInert = meta.story({
  play: async ({ canvas }) => {
    onSubmit.mockClear();
    const save = canvas.getByRole('button', { name: 'Save' });
    save.focus();
    await keyReal('{Enter}');
    await expect(save).toHaveAttribute('aria-disabled', 'true');
    canvas.getByRole('textbox', { name: 'Note' }).focus();
    await keyReal('a{Enter}');
    await expect(screen.queryByRole('dialog')).toBeNull();
    canvas.getByRole('button', { name: 'Custom' }).click();
    canvas.getByRole('button', { name: 'More' }).focus();
    await keyReal('{Enter}{ArrowDown}');
    await expect(screen.queryByRole('menu')).toBeNull();
    await expect(onSubmit).not.toHaveBeenCalled();
  },
  render: (args) => <Leaving {...args} />,
});

// What a toolbar gives its Buttons stops at an overlay opened from it.
export const OverlaysReset = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Adjust' }));
    const apply = await screen.findByRole('button', { name: 'Apply' });
    await expect(apply).toBeDisabled();
    await expect(apply).toHaveAttribute('data-intent', 'primary');
  },
  render: (args) => (
    <Toolbar {...args}>
      <PopoverTrigger>
        <Button>Adjust</Button>
        <Popover aria-label="Adjust">
          <Button isDisabled>Apply</Button>
        </Popover>
      </PopoverTrigger>
    </Toolbar>
  ),
});

function Zoom(args: React.ComponentProps<typeof Toolbar>) {
  const [zoom, setZoom] = useState(2);
  return (
    <form onSubmit={onSubmit}>
      <Toolbar {...args}>
        <TooltipTrigger>
          <Button
            aria-label="Zoom out"
            isDisabled={zoom === 1}
            onPress={() => setZoom(zoom - 1)}
            size="icon"
            type="submit"
          >
            <Icon.Minus aria-hidden />
          </Button>
          <Tooltip>Zoom out</Tooltip>
        </TooltipTrigger>
        <Button
          aria-label="Zoom in"
          onPress={() => setZoom(zoom + 1)}
          size="icon"
        >
          <Icon.Plus aria-hidden />
        </Button>
        <span>{zoom}×</span>
      </Toolbar>
    </form>
  );
}

// A Button that turns itself off at its limit keeps focus, so the arrow keys
// still work from it; pressing it does nothing, a form's submit included.
export const DisabledKeepsFocus = meta.story({
  play: async ({ canvas }) => {
    onSubmit.mockClear();
    const out = canvas.getByRole('button', { name: 'Zoom out' });
    out.focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByText('1×')).toBeVisible();
    await expect(onSubmit).toHaveBeenCalledTimes(1);
    await expect(out).toHaveFocus();
    await expect(out).toHaveAttribute('aria-disabled', 'true');
    // Less faded than without focus, so its outline still shows.
    await waitFor(() => expect(getComputedStyle(out).opacity).toBe('0.75'));
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    out.click();
    await expect(canvas.getByText('1×')).toBeVisible();
    await expect(onSubmit).toHaveBeenCalledTimes(1);
    // Its tooltip still follows focus rather than staying open behind it.
    await press('{ArrowRight}', 'Zoom in');
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    await press('{ArrowLeft}', 'Zoom out');
    await expect(await screen.findByRole('tooltip')).toBeVisible();
    await press('{ArrowRight}', 'Zoom in');
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByText('2×')).toBeVisible();
    await expect(out).not.toHaveAttribute('aria-disabled');
  },
  render: (args) => <Zoom {...args} />,
});

// Keys pressed in a menu opened from the toolbar are the menu's, and closing
// it returns to its Button. On a Select, Left and Right move along the toolbar
// rather than change its value.
export const MenusAndSelects = meta.story({
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: 'More' }).focus();
    await userEvent.keyboard('{Enter}');
    const rotate = await screen.findByRole('menuitem', { name: 'Rotate' });
    await waitFor(() => expect(rotate).toHaveFocus());
    await userEvent.keyboard('{End}');
    await waitFor(() =>
      expect(screen.getByRole('menuitem', { name: 'Print' })).toHaveFocus(),
    );
    await userEvent.keyboard('{ArrowRight}');
    await expect(screen.getByRole('menuitem', { name: 'Print' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expectFocus('More');
    await userEvent.keyboard('{ArrowRight}');
    const select = canvas.getByRole('button', { name: /Page/u });
    await expect(select).toHaveFocus();
    await press('{ArrowRight}', 'Last');
    await expect(select).toHaveTextContent('Page 1');
  },
  render: (args) => (
    <Toolbar {...args}>
      <DropdownMenuTrigger>
        <Button>More</Button>
        <DropdownMenu>
          <DropdownMenuItem>Rotate</DropdownMenuItem>
          <DropdownMenuItem>Print</DropdownMenuItem>
        </DropdownMenu>
      </DropdownMenuTrigger>
      <SelectRoot aria-label="Page" defaultValue="1">
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem id="1">Page 1</SelectItem>
          <SelectItem id="2">Page 2</SelectItem>
        </SelectContent>
      </SelectRoot>
      <Button>Last</Button>
    </Toolbar>
  ),
});
