import { parseDate, parseTime } from '@internationalized/date';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Checkbox } from '@oakoss/ui/components/ui/inputs/checkbox';
import { CheckboxGroup } from '@oakoss/ui/components/ui/inputs/checkbox-group';
import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { DateField } from '@oakoss/ui/components/ui/inputs/date-field';
import { DatePicker } from '@oakoss/ui/components/ui/inputs/date-picker';
import { DateRangePicker } from '@oakoss/ui/components/ui/inputs/date-range-picker';
import { FileField } from '@oakoss/ui/components/ui/inputs/file-field/file-field';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { InputOTP } from '@oakoss/ui/components/ui/inputs/input-otp';
import { NativeSelect } from '@oakoss/ui/components/ui/inputs/native-select';
import { NumberField } from '@oakoss/ui/components/ui/inputs/number-field';
import { PartialDateField } from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';
import {
  RadioGroup,
  RadioGroupItem,
} from '@oakoss/ui/components/ui/inputs/radio-group';
import { SearchField } from '@oakoss/ui/components/ui/inputs/search-field';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { Switch } from '@oakoss/ui/components/ui/inputs/switch';
import {
  TextareaField,
  TextField,
} from '@oakoss/ui/components/ui/inputs/text-field';
import { TimeField } from '@oakoss/ui/components/ui/inputs/time-field';
import { type ReactNode, useState } from 'react';
import { expect, screen, userEvent } from 'storybook/test';

import preview from '../../.storybook/preview';

const meta = preview.meta({ title: 'Inputs/Form/Disabled' });

const day = parseDate('2026-03-14');

type Lock = { isDisabled: boolean; isReadOnly: boolean };

function Choices({ isDisabled, isReadOnly }: Lock) {
  const lock = { isDisabled, isReadOnly };
  return (
    <>
      <Checkbox {...lock} defaultSelected name="checkbox" value="x">
        Agree
      </Checkbox>
      <CheckboxGroup {...lock} defaultValue={['x']} label="Boxes" name="boxes">
        <Checkbox value="x">Box</Checkbox>
      </CheckboxGroup>
      <NativeSelect
        aria-label="Native"
        defaultValue="x"
        disabled={isDisabled}
        name="native"
      >
        <option value="x">Ash</option>
      </NativeSelect>
      <RadioGroup {...lock} defaultValue="x" label="Radios" name="radio">
        <RadioGroupItem value="x">Radio</RadioGroupItem>
      </RadioGroup>
      <Select
        defaultValue="x"
        isDisabled={isDisabled}
        label="Shrub"
        name="select"
      >
        <SelectItem id="x">Ash</SelectItem>
      </Select>
      <Switch {...lock} defaultSelected name="switch" value="x">
        Notify
      </Switch>
    </>
  );
}

function Comboboxes(lock: Lock) {
  const option = <ComboboxItem id="x">Ash</ComboboxItem>;
  return (
    <>
      <Combobox {...lock} defaultValue="x" label="Tree" name="combobox">
        {option}
      </Combobox>
      <Combobox
        {...lock}
        allowsCustomValue
        defaultInputValue="Elm"
        label="Other"
        name="combobox-text"
      >
        {option}
      </Combobox>
    </>
  );
}

function Dates(lock: Lock) {
  return (
    <>
      <DateField {...lock} defaultValue={day} label="Date" name="date" />
      <DatePicker {...lock} defaultValue={day} label="Due" name="date-picker" />
      <DateRangePicker
        {...lock}
        defaultValue={{ end: day, start: day }}
        endName="range-end"
        label="Trip"
        startName="range-start"
      />
      <PartialDateField
        {...lock}
        dateName="partial-date"
        defaultValue={{ date: { year: 1999 }, text: '1999' }}
        label="Born"
        name="partial-text"
      />
      <TimeField
        {...lock}
        defaultValue={parseTime('10:00')}
        label="Time"
        name="time"
      />
    </>
  );
}

// Turns what's in the form off, or read-only, and back.
function Locking({
  children: Fields,
  errors,
}: {
  children: (lock: Lock) => ReactNode;
  errors?: Record<string, string>;
}) {
  const [lock, setLock] = useState({ isDisabled: false, isReadOnly: false });
  return (
    <>
      <Form className="max-w-xs" {...(errors && { validationErrors: errors })}>
        <Fields {...lock} />
      </Form>
      <Button
        onPress={() => {
          setLock({ ...lock, isDisabled: !lock.isDisabled });
        }}
      >
        Disabled
      </Button>
      <Button
        onPress={() => {
          setLock({ ...lock, isReadOnly: !lock.isReadOnly });
        }}
      >
        Read-only
      </Button>
    </>
  );
}

function press(name: string) {
  return userEvent.click(screen.getByRole('button', { name }));
}

function sent() {
  const form = document.querySelector('form');
  const entries = form ? new FormData(form).entries() : [];
  return new Map(
    Iterator.from(entries).map(([name, value]) => [
      name,
      value instanceof File ? value.name : value,
    ]),
  );
}

function Texts(lock: Lock) {
  return (
    <>
      <FileField isDisabled={lock.isDisabled} label="Photo" name="file" />
      <InputOTP
        defaultValue="1234"
        isDisabled={lock.isDisabled}
        label="Code"
        length={4}
        name="code"
      />
      <NumberField {...lock} defaultValue={3} label="Count" name="number" />
      <SearchField {...lock} defaultValue="a" label="Find" name="search" />
      <TextareaField {...lock} defaultValue="a" label="Area" name="textarea" />
      <TextField {...lock} defaultValue="a" label="Text" name="text" />
    </>
  );
}

// Every field that takes a form name. As with a native control, a disabled field's value stays out of the form, and
// a read-only one's goes with it.
export const SendsNothing = meta.story({
  play: async () => {
    const all = new Map([
      ['boxes', 'x'],
      ['checkbox', 'x'],
      ['code', '1234'],
      ['combobox-text', 'Elm'],
      ['combobox', 'x'],
      ['date-picker', '2026-03-14'],
      ['date', '2026-03-14'],
      ['file', ''],
      ['native', 'x'],
      ['number', '3'],
      ['partial-date', '1999'],
      ['partial-text', '1999'],
      ['radio', 'x'],
      ['range-end', '2026-03-14'],
      ['range-start', '2026-03-14'],
      ['search', 'a'],
      ['select', 'x'],
      ['switch', 'x'],
      ['text', 'a'],
      ['textarea', 'a'],
      ['time', '10:00:00'],
    ]);
    await expect(sent()).toEqual(all);
    await press('Read-only');
    await expect(sent()).toEqual(all);
    await press('Disabled');
    await expect(sent()).toEqual(new Map());
    await press('Disabled');
    await expect(sent()).toEqual(all);
  },
  render: () => (
    <Locking>
      {(lock) => (
        <>
          <Texts {...lock} />
          <Choices {...lock} />
          <Dates {...lock} />
          <Comboboxes {...lock} />
        </>
      )}
    </Locking>
  ),
});

// A server's error finds its field by name, whether the field is on or off.
export const ShowsServerError = meta.story({
  play: async () => {
    await expect(screen.getByText('Pick another.')).toBeVisible();
    await press('Disabled');
    await expect(screen.getByText('Pick another.')).toBeVisible();
  },
  render: () => (
    <Locking errors={{ combobox: 'Pick another.' }}>
      {(lock) => (
        <Combobox {...lock} defaultValue="ash" label="Tree" name="combobox">
          <ComboboxItem id="ash">Ash</ComboboxItem>
        </Combobox>
      )}
    </Locking>
  ),
});
