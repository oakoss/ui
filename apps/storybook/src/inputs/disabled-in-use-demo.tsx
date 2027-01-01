import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { DatePicker } from '@oakoss/ui/components/ui/inputs/date-picker';
import { DateRangePicker } from '@oakoss/ui/components/ui/inputs/date-range-picker';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import { PartialDateField } from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import { type ReactNode, useEffect, useState } from 'react';
import { expect, fn, screen, waitFor } from 'storybook/test';

import { keyReal, tabReal } from '#/helpers/keyboard';

export const onChange = fn<(value: unknown) => void>();
export const onOpenChange = fn<(isOpen: boolean) => void>();
export const onSubmit = fn<() => void>();

type Control = (props: {
  isDisabled: boolean;
  onChange: (value: unknown) => void;
}) => ReactNode;

// Turns the control between two fields off and on, as a server's reply would.
const toggle = new EventTarget();

// With savesAfter, each change turns the control off that many milliseconds
// later, until the next flip.
export function Between({
  control,
  savesAfter,
}: {
  control: Control;
  savesAfter?: number;
}) {
  const [isDisabled, setIsDisabled] = useFlipped();
  return (
    <form
      className="flex max-w-xs flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <Input aria-label="Before" />
      {control({
        isDisabled,
        onChange: (value) => {
          onChange(value);
          if (savesAfter === 0) setIsDisabled(true);
          else if (savesAfter !== undefined) setTimeout(flip, savesAfter);
        },
      })}
      <Input aria-label="After" />
      <Button type="submit">Save</Button>
    </form>
  );
}

export function flip() {
  toggle.dispatchEvent(new Event('flip'));
}

// Off and on again with each flip.
export function useFlipped() {
  const [isOff, setIsOff] = useState(false);
  useEffect(() => {
    const listener = () => setIsOff((wasOff) => !wasOff);
    toggle.addEventListener('flip', listener);
    return () => toggle.removeEventListener('flip', listener);
  }, []);
  return [isOff, setIsOff] as const;
}

export const select: Control = (props) => (
  <Select {...props} label="Tree">
    <SelectItem id="ash">Ash</SelectItem>
    <SelectItem id="birch">Birch</SelectItem>
  </Select>
);
export const combobox: Control = (props) => (
  <Combobox
    {...props}
    allowsCustomValue
    defaultValue="ash"
    label="Tree"
    onOpenChange={onOpenChange}
  >
    <ComboboxItem id="ash">Ash</ComboboxItem>
    <ComboboxItem id="birch">Birch</ComboboxItem>
  </Combobox>
);
export const menu: Control = ({ isDisabled, onChange: onAction }) => (
  <DropdownMenuTrigger>
    <Button isDisabled={isDisabled}>Options</Button>
    <DropdownMenu onAction={onAction}>
      <DropdownMenuItem id="archive">Archive</DropdownMenuItem>
      <DropdownMenuItem id="delete">Delete</DropdownMenuItem>
    </DropdownMenu>
  </DropdownMenuTrigger>
);
export const datePicker: Control = (props) => (
  <DatePicker {...props} label="Born" onOpenChange={onOpenChange} />
);
export const rangePicker: Control = (props) => (
  <DateRangePicker {...props} label="Trip" />
);
export const partialDate: Control = (props) => (
  <PartialDateField {...props} label="Born" />
);

export const popup = () =>
  document.querySelector('[role=listbox], [role=menu], [role=dialog]');

export const field = (name: string) => screen.getByRole('textbox', { name });

export const trigger = (name: RegExp) => screen.getByRole('button', { name });

// The control holds focus, and its outline shows if it has one, as it does for
// keys: a fade on it or around it would take it under 3:1.
export async function holdsFocus(control: HTMLElement) {
  await waitFor(() => expect(control).toHaveAttribute('aria-disabled', 'true'));
  await waitFor(() => expect(control).toHaveFocus());
  const outlined =
    control.closest('[data-slot=input-group]:has(input:focus)') ?? control;
  if (getComputedStyle(outlined).outlineStyle === 'none') return;
  await waitFor(() => expect(shownOpacity(outlined)).toBeGreaterThan(0.74));
}

// Disabled with its popup open, a control closes it, changes nothing and keeps
// the place: Tab goes on from it.
export async function keepsPlace(control: HTMLElement) {
  flip();
  await waitFor(() => expect(popup()).toBeNull());
  await holdsFocus(control);
  await keyReal('{Enter}');
  await expect(popup()).toBeNull();
  await expect(onChange).not.toHaveBeenCalled();
  await expect(onSubmit).not.toHaveBeenCalled();
  await leavesPlace(control);
}

export async function leavesPlace(control: HTMLElement) {
  await tabReal();
  await expect(field('After')).toHaveFocus();
  // Left alone, it's a disabled control like any other.
  await waitFor(() => expect(control).toBeDisabled());
}

export async function opened(control: HTMLElement, key = '{Enter}') {
  control.focus();
  await keyReal(key);
  await waitFor(() => expect(popup()).toBeVisible());
}

// A control that turns off while it saves a pick keeps focus too, and has it
// when it's back on.
export async function savesInPlace(control: HTMLElement) {
  await waitFor(() => expect(onChange).toHaveBeenCalledOnce());
  await waitFor(() => expect(popup()).toBeNull());
  await holdsFocus(control);
  flip();
  await waitFor(() => expect(control).not.toHaveAttribute('aria-disabled'));
  await expect(control).toHaveFocus();
  await expect(control).toBeEnabled();
  await tabReal();
  await expect(field('After')).toHaveFocus();
}

function shownOpacity(element: Element | null): number {
  if (!element) return 1;
  const { opacity } = getComputedStyle(element);
  return Number(opacity) * shownOpacity(element.parentElement);
}
