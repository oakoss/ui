import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { RangeCalendar } from '@oakoss/ui/components/ui/inputs/calendar';
import { DatePicker } from '@oakoss/ui/components/ui/inputs/date-picker';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import {
  Dialog,
  DialogTitle,
  DialogTrigger,
} from '@oakoss/ui/components/ui/overlays/dialog';
import {
  Drawer,
  DrawerTitle,
  DrawerTrigger,
} from '@oakoss/ui/components/ui/overlays/drawer';
import {
  Popover,
  PopoverTrigger,
} from '@oakoss/ui/components/ui/overlays/popover';
import { Disclosure, DisclosurePanel } from 'react-aria-components';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import { wait } from '#/helpers/announcer';
import { keyReal, tabReal } from '#/helpers/keyboard';

import preview from '../../.storybook/preview';
import {
  Between,
  datePicker,
  field,
  flip,
  holdsFocus,
  keepsPlace,
  leavesPlace,
  menu,
  onChange,
  onOpenChange,
  onSubmit,
  opened,
  partialDate,
  popup,
  rangePicker,
  savesInPlace,
  select,
  trigger,
} from './disabled-in-use-demo';

const meta = preview.meta({
  beforeEach: () => {
    onChange.mockClear();
    onOpenChange.mockClear();
    onSubmit.mockClear();
  },
  title: 'Inputs/Disabled In Use',
});

function today() {
  const day = document.querySelector<HTMLElement>('[role=button][data-today]');
  if (!day) throw new Error('No today');
  return day;
}

export const SelectOpen = meta.story({
  play: async () => {
    await opened(trigger(/Tree/u));
    await keepsPlace(trigger(/Tree/u));
  },
  render: () => <Between control={select} />,
  tags: ['dark'],
});

export const MenuOpen = meta.story({
  play: async () => {
    await opened(trigger(/Options/u));
    await keepsPlace(trigger(/Options/u));
  },
  render: () => <Between control={menu} />,
});

// Opened from a date's segment, which can't take focus back while disabled.
// Alt and an arrow, which open the calendar, don't.
export const DatePickerOpen = meta.story({
  play: async () => {
    const [segment] = screen.getAllByRole('spinbutton');
    if (!segment) throw new Error('No segment');
    await opened(segment, '{Alt>}{ArrowDown}{/Alt}');
    flip();
    await holdsFocus(trigger(/Calendar/u));
    onOpenChange.mockClear();
    await keyReal('{Alt>}{ArrowDown}{/Alt}');
    await expect(onOpenChange).not.toHaveBeenCalled();
    await leavesPlace(trigger(/Calendar/u));
  },
  render: () => <Between control={datePicker} />,
});

// Half a range is dropped, not saved.
export const DateRangeHalfPicked = meta.story({
  play: async () => {
    await opened(trigger(/Calendar/u));
    await keyReal('{Enter}');
    await keyReal('{ArrowRight}');
    await keepsPlace(trigger(/Calendar/u));
  },
  render: () => <Between control={rangePicker} />,
});

export const PartialDateOpen = meta.story({
  play: async () => {
    await opened(trigger(/date/iu));
    await keepsPlace(trigger(/date/iu));
  },
  render: () => <Between control={partialDate} />,
});

// Also for a calendar alone whose app saves a range as focus leaves.
export const RangeCalendarHalfPicked = meta.story({
  play: async () => {
    const day = today();
    day.focus();
    await keyReal('{Enter}');
    await keyReal('{ArrowRight}');
    trigger(/Help/u).focus();
    flip();
    await waitFor(() => expect(day).toHaveAttribute('aria-disabled', 'true'));
    await tabReal();
    await expect(field('After')).toHaveFocus();
    await expect(onChange).not.toHaveBeenCalled();
  },
  render: () => (
    <Between
      control={(props) => (
        <RangeCalendar
          {...props}
          aria-label="Trip"
          commitBehavior="select"
          footer={<Button>Help</Button>}
        />
      )}
    />
  ),
});

// A press that began on an option before its control was disabled picks nothing
// as it ends, and the list goes at once, so a press right after can't either.
const picksNothing = async (
  role: 'menuitem' | 'option',
  control: HTMLElement,
) => {
  const [, item] = screen.getAllByRole(role);
  if (!item) throw new Error('No item');
  await userEvent.pointer({ keys: '[MouseLeft>]', target: item });
  const goneAtOnce = new Promise<boolean>((resolve) => {
    new MutationObserver((_, observer) => {
      observer.disconnect();
      requestAnimationFrame(() => resolve(popup() === null));
    }).observe(control, { attributeFilter: ['aria-disabled', 'disabled'] });
  });
  flip();
  await expect(await goneAtOnce).toBe(true);
  await userEvent.pointer({ keys: '[/MouseLeft]' });
  await expect(onChange).not.toHaveBeenCalled();
};

export const SelectPressHeld = meta.story({
  play: async () => {
    await opened(trigger(/Tree/u));
    await picksNothing('option', trigger(/Tree/u));
  },
  render: () => <Between control={select} />,
});

export const MenuPressHeld = meta.story({
  play: async () => {
    await opened(trigger(/Options/u));
    await picksNothing('menuitem', trigger(/Options/u));
  },
  render: () => <Between control={menu} />,
});

export const SelectSaves = meta.story({
  play: async () => {
    await opened(trigger(/Tree/u));
    await keyReal('{ArrowDown}{Enter}');
    await savesInPlace(trigger(/Tree/u));
  },
  render: () => <Between control={select} savesAfter={0} />,
});

// Disabled while its list still fades out.
export const SelectSavesLater = SelectSaves.extend({
  render: () => <Between control={select} savesAfter={30} />,
});

// An arrow changes a Select without opening it.
export const SelectSavesClosed = meta.story({
  play: async () => {
    trigger(/Tree/u).focus();
    await keyReal('{ArrowRight}');
    await savesInPlace(trigger(/Tree/u));
  },
  render: () => <Between control={select} savesAfter={0} />,
});

export const MenuSaves = meta.story({
  play: async () => {
    await opened(trigger(/Options/u));
    await keyReal('{Enter}');
    await savesInPlace(trigger(/Options/u));
  },
  render: () => <Between control={menu} savesAfter={0} />,
});

// Focus the user moved stays where it is, a click on the page included.
export const MovedOn = meta.story({
  play: async () => {
    const after = field('After');
    after.focus();
    flip();
    await waitFor(() => expect(trigger(/Tree/u)).toBeDisabled());
    await expect(after).toHaveFocus();
    flip();
    await waitFor(() => expect(trigger(/Tree/u)).toBeEnabled());
    trigger(/Tree/u).focus();
    await userEvent.click(document.body);
    trigger(/Tree/u).blur();
    flip();
    await waitFor(() => expect(trigger(/Tree/u)).toBeDisabled());
    await wait(100);
    await expect(document.body).toHaveFocus();
  },
  render: () => <Between control={select} />,
});

// A dialog or popover isn't its button's value: someone may be halfway through
// it. Its button takes focus once it's closed.
const staysOpen = async () => {
  await opened(trigger(/Edit/u));
  flip();
  // Longer than either takes to fade out.
  await wait(500);
  await expect(popup()).toBeVisible();
  field('Note').focus();
  await keyReal('{Escape}');
  await waitFor(() => expect(popup()).toBeNull());
  await waitFor(() => expect(trigger(/Edit/u)).toHaveFocus());
};

export const DialogStaysOpen = meta.story({
  play: staysOpen,
  render: () => (
    <Between
      control={({ isDisabled }) => (
        <DialogTrigger>
          <Button isDisabled={isDisabled}>Edit</Button>
          <Dialog showCloseButton={false}>
            <DialogTitle>Edit record</DialogTitle>
            <Button>First</Button>
            <Input aria-label="Note" />
          </Dialog>
        </DialogTrigger>
      )}
    />
  ),
});

export const PopoverStaysOpen = meta.story({
  play: staysOpen,
  render: () => (
    <Between
      control={({ isDisabled }) => (
        <PopoverTrigger>
          <Button isDisabled={isDisabled}>Edit</Button>
          <Popover aria-label="Edit record">
            <Button>First</Button>
            <Input aria-label="Note" />
          </Popover>
        </PopoverTrigger>
      )}
    />
  ),
});

// A control in a dialog leaves the dialog open, and lets go once focus moves to
// the next field there.
export const InsideDialog = meta.story({
  play: async () => {
    await userEvent.click(trigger(/Edit/u));
    await screen.findByRole('dialog');
    await wait(300);
    const control = trigger(/Tree/u);
    control.focus();
    await keyReal('{Enter}');
    await screen.findByRole('listbox');
    flip();
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    await wait(500);
    await expect(screen.getByRole('dialog')).toBeVisible();
    await holdsFocus(control);
    await leavesPlace(control);
  },
  render: () => (
    <DialogTrigger>
      <Button>Edit</Button>
      <Dialog>
        <DialogTitle>Edit record</DialogTitle>
        <Between control={select} />
      </Dialog>
    </DialogTrigger>
  ),
});

// Picked with the mouse, and disabled while the calendar fades out.
export const DatePickerSavesLater = meta.story({
  play: async () => {
    await opened(trigger(/Calendar/u));
    await userEvent.click(today());
    await savesInPlace(trigger(/Calendar/u));
  },
  render: () => <Between control={datePicker} savesAfter={50} />,
});

// An open section's button, disabled along with a Select in it, takes no focus
// that belongs to the Select.
export const InsideDisclosure = meta.story({
  play: async () => {
    await opened(trigger(/Tree/u));
    await keepsPlace(trigger(/Tree/u));
  },
  render: () => (
    <Between
      control={(props) => (
        <Disclosure defaultExpanded isDisabled={props.isDisabled}>
          <Button slot="trigger">Details</Button>
          <DisclosurePanel>{select(props)}</DisclosurePanel>
        </Disclosure>
      )}
    />
  ),
});

// An app's own animation that never ends doesn't keep the list, or crash it.
export const EndlessAnimation = meta.story({
  play: async () => {
    await opened(trigger(/Tree/u));
    document
      .querySelector('[data-slot=select-content]')
      ?.animate([{ opacity: 1 }, { opacity: 0.9 }], {
        duration: 500,
        iterations: Infinity,
      });
    await keepsPlace(trigger(/Tree/u));
  },
  render: () => <Between control={select} />,
});

// A button with a menu of its own in the field takes no focus from the
// calendar's.
export const SecondButton = meta.story({
  play: async () => {
    await opened(trigger(/Calendar/u));
    flip();
    await holdsFocus(trigger(/Calendar/u));
    await leavesPlace(trigger(/Calendar/u));
  },
  render: () => (
    <Between
      control={(props) => (
        <DatePicker {...props} end={menu(props)} label="Born" />
      )}
    />
  ),
});

// Disabled as the dialog it opened fades out, or with a list open inside it, a
// dialog's button takes focus back.
export const DialogSaves = meta.story({
  play: async () => {
    await opened(trigger(/Edit/u));
    await userEvent.click(trigger(/Save record/u));
    await waitFor(() => expect(popup()).toBeNull());
    await holdsFocus(trigger(/Edit/u));
  },
  render: () => (
    <Between
      control={({ isDisabled, onChange: onSave }) => (
        <DialogTrigger>
          <Button isDisabled={isDisabled}>Edit</Button>
          <Dialog>
            <DialogTitle>Edit record</DialogTitle>
            <Button onPress={onSave} slot="close">
              Save record
            </Button>
          </Dialog>
        </DialogTrigger>
      )}
      savesAfter={50}
    />
  ),
});

export const DrawerSaves = DialogSaves.extend({
  render: () => (
    <Between
      control={({ isDisabled, onChange: onSave }) => (
        <DrawerTrigger>
          <Button isDisabled={isDisabled}>Edit</Button>
          <Drawer>
            <DrawerTitle>Edit record</DrawerTitle>
            <Button onPress={onSave} slot="close">
              Save record
            </Button>
          </Drawer>
        </DrawerTrigger>
      )}
      savesAfter={50}
    />
  ),
});

// Disabled once the drawer is gone, before React Aria gives focus back.
export const DrawerJustGone = DrawerSaves.extend({
  play: async () => {
    await opened(trigger(/Edit/u));
    const observer = new MutationObserver(() => {
      if (popup()) return;
      observer.disconnect();
      // React renders a click's update at once, so it lands in the gap.
      document.addEventListener('click', flip, { once: true });
      document.body.click();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    trigger(/Close/u).focus();
    await keyReal('{Enter}');
    await waitFor(() => expect(popup()).toBeNull());
    await holdsFocus(trigger(/Edit/u));
  },
});

// Pressing the page as the drawer goes leaves the button for good.
export const PressAsDrawerGoes = DrawerSaves.extend({
  play: async () => {
    await opened(trigger(/Edit/u));
    const button = trigger(/Edit/u);
    const observer = new MutationObserver(() => {
      if (popup()) return;
      observer.disconnect();
      document.body.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true }),
      );
      document.addEventListener('click', flip, { once: true });
      document.body.click();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    trigger(/Close/u).focus();
    await keyReal('{Enter}');
    await waitFor(() => expect(button).toBeDisabled());
  },
});

export const DialogWithListOpen = meta.story({
  play: async () => {
    await opened(trigger(/Edit/u));
    trigger(/Tree/u).focus();
    await keyReal('{Enter}');
    await screen.findByRole('listbox');
    flip();
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    await holdsFocus(trigger(/Tree/u));
    await keyReal('{Escape}');
    await waitFor(() => expect(popup()).toBeNull());
    await holdsFocus(trigger(/Edit/u));
  },
  render: () => (
    <Between
      control={(props) => (
        <DialogTrigger>
          <Button isDisabled={props.isDisabled}>Edit</Button>
          <Dialog>
            <DialogTitle>Edit record</DialogTitle>
            {select(props)}
          </Dialog>
        </DialogTrigger>
      )}
    />
  ),
});
