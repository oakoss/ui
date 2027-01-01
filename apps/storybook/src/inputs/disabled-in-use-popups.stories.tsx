import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Calendar } from '@oakoss/ui/components/ui/inputs/calendar';
import { DateInput } from '@oakoss/ui/components/ui/inputs/date-field';
import {
  DatePicker,
  DatePickerContent,
  DatePickerGroup,
} from '@oakoss/ui/components/ui/inputs/date-picker';
import { FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import {
  SelectContent,
  SelectItem,
  SelectRoot,
  SelectTrigger,
  SelectValue,
} from '@oakoss/ui/components/ui/inputs/select';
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
import { Popover } from '@oakoss/ui/components/ui/overlays/popover';
import { useRef, useState } from 'react';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import { wait } from '#/helpers/announcer';
import { keyReal } from '#/helpers/keyboard';

import preview from '../../.storybook/preview';
import {
  Between,
  flip,
  holdsFocus,
  leavesPlace,
  opened,
  popup,
  select,
  trigger,
  useFlipped,
} from './disabled-in-use-demo';

// Which control a popup belongs to, and whether that one is off.
const meta = preview.meta({ title: 'Inputs/Disabled In Use/Popups' });

// A fade out long enough to tell whether it was skipped.
const slowFade = 'exiting:duration-1000';
const skipsFade = () =>
  waitFor(() => expect(popup()).toBeNull(), { timeout: 500 });

// Closed while it fades in, a popup would only fade out that far.
async function openedFully(control: HTMLElement) {
  await opened(control);
  await wait(250);
}

// Only the button knows it's off, and it turns off once the menu is closing.
export const ButtonKnowsAlone = meta.story({
  play: async () => {
    await openedFully(trigger(/Options/u));
    await keyReal('{Escape}');
    await expect(popup()).toBeVisible();
    flip();
    await skipsFade();
  },
  render: () => (
    <DropdownMenuTrigger>
      <FlippedButton>Options</FlippedButton>
      <DropdownMenu className={slowFade}>
        <DropdownMenuItem id="archive">Archive</DropdownMenuItem>
      </DropdownMenu>
    </DropdownMenuTrigger>
  ),
});

function FlippedButton(props: { 'aria-haspopup'?: 'menu'; children: string }) {
  const [isOff] = useFlipped();
  return <Button {...props} isDisabled={isOff} />;
}

// Read-only turns off the calendar's button and leaves the field on, and its text
// unfaded, which the contrast check sees.
export const DateTurnsReadOnly = meta.story({
  play: async () => {
    await openedFully(trigger(/Calendar/u));
    flip();
    await skipsFade();
    await holdsFocus(trigger(/Calendar/u));
  },
  render: () => (
    <Between
      control={({ isDisabled }) => (
        <DatePicker isReadOnly={isDisabled}>
          <FieldLabel>Born</FieldLabel>
          <DatePickerGroup>
            <DateInput />
          </DatePickerGroup>
          <DatePickerContent className={slowFade}>
            <Calendar />
          </DatePickerContent>
        </DatePicker>
      )}
    />
  ),
});

// A button in a dialog that opens a menu its own way isn't the dialog's.
export const OtherMenuInDialog = meta.story({
  play: async () => {
    await opened(trigger(/Edit/u));
    flip();
    await waitFor(() => expect(trigger(/More/u)).toBeDisabled());
    await wait(300);
    await expect(popup()).toBeVisible();
  },
  render: () => (
    <DialogTrigger>
      <Button>Edit</Button>
      <Dialog>
        <DialogTitle>Edit record</DialogTitle>
        <FlippedButton aria-haspopup="menu">More</FlippedButton>
      </Dialog>
    </DialogTrigger>
  ),
});

// A popover the app opens in a dialog is its own button's, not the dialog's.
export const PopoverInDialog = meta.story({
  play: async () => {
    await opened(trigger(/Edit/u));
    await userEvent.click(trigger(/More/u));
    const first = await screen.findByRole('button', { name: 'First' });
    first.focus();
    flip();
    await keyReal('{Escape}');
    await waitFor(() => expect(first).not.toBeInTheDocument());
    await holdsFocus(trigger(/More/u));
  },
  render: () => (
    <DialogTrigger>
      <Button>Edit</Button>
      <Dialog>
        <DialogTitle>Edit record</DialogTitle>
        <OwnPopover />
      </Dialog>
    </DialogTrigger>
  ),
});

function OwnPopover() {
  const [isOff] = useFlipped();
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        isDisabled={isOff}
        onPress={() => setIsOpen(true)}
        ref={buttonRef}
      >
        More
      </Button>
      <Popover
        aria-label="More"
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        triggerRef={buttonRef}
      >
        <Button>First</Button>
      </Popover>
    </>
  );
}

// An app that takes focus off a held control is done with it.
export const BlurredWhileHeld = meta.story({
  play: async () => {
    await opened(trigger(/Tree/u));
    flip();
    await holdsFocus(trigger(/Tree/u));
    trigger(/Tree/u).blur();
    await waitFor(() => expect(trigger(/Tree/u)).toBeDisabled());
  },
  render: () => <Between control={select} />,
});

// A list placed by something else is still its own button's.
export const PlacedElsewhere = meta.story({
  play: async () => {
    await openedFully(trigger(/Tree/u));
    flip();
    await skipsFade();
    await holdsFocus(trigger(/Tree/u));
    await leavesPlace(trigger(/Tree/u));
  },
  render: () => <Between control={(props) => <PlacedSelect {...props} />} />,
});

function PlacedSelect(props: Parameters<typeof select>[0]) {
  const placeRef = useRef<HTMLDivElement>(null);
  return (
    <div ref={placeRef}>
      <SelectRoot {...props}>
        <FieldLabel>Tree</FieldLabel>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className={slowFade} triggerRef={placeRef}>
          <SelectItem id="ash">Ash</SelectItem>
          <SelectItem id="birch">Birch</SelectItem>
        </SelectContent>
      </SelectRoot>
    </div>
  );
}
