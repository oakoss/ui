import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  type PartialStrings,
  StringsProvider,
} from '@oakoss/ui/components/strings-provider';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Checkbox } from '@oakoss/ui/components/ui/inputs/checkbox';
import {
  CheckboxGroup,
  CheckboxGroupItem,
} from '@oakoss/ui/components/ui/inputs/checkbox-group';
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
import { NumberField } from '@oakoss/ui/components/ui/inputs/number-field';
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
import { PaginationLink } from '@oakoss/ui/components/ui/navigation/pagination';
import {
  Dialog,
  DialogFooter,
  DialogTrigger,
} from '@oakoss/ui/components/ui/overlays/dialog';
import {
  Drawer,
  DrawerTrigger,
} from '@oakoss/ui/components/ui/overlays/drawer';
import { Sheet, SheetTrigger } from '@oakoss/ui/components/ui/overlays/sheet';
import { useState } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import { Demo, demoStore, resetDemoStore } from '../feedback/toast-demo';

const meta = {
  component: StringsProvider,
  title: 'Foundations/Strings provider',
} satisfies Meta<typeof StringsProvider>;

export default meta;

type Story = StoryObj;

const french = {
  dialog: { closeLabel: 'Fermer' },
  required: { textField: 'Saisissez une valeur.' },
};

const german = { required: { textField: 'Geben Sie einen Wert ein.' } };

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

const errorsIn = (root: HTMLElement) =>
  [...root.querySelectorAll('[data-slot="field-error"]')].map(
    (error) => error.textContent,
  );

// A prop, then the nearest provider, then English; an undefined or
// blank string words nothing.
export const Precedence: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole('button').map((button) => button.textContent),
    ).toEqual([
      'Close',
      'Fermer',
      'Annuler',
      'Fermer',
      'Fermer',
      'Fermer',
      'Quitter',
    ]);
  },
  render: () => (
    <>
      <DialogFooter showCloseButton />
      <StringsProvider strings={french}>
        <DialogFooter showCloseButton />
        <DialogFooter closeLabel="Annuler" showCloseButton />
        <DialogFooter closeLabel={undefined} showCloseButton />
        <StringsProvider strings={{ dialog: { closeLabel: undefined } }}>
          <DialogFooter showCloseButton />
        </StringsProvider>
        <StringsProvider strings={{ dialog: { closeLabel: ' ' } }}>
          <DialogFooter showCloseButton />
        </StringsProvider>
        <StringsProvider strings={{ dialog: { closeLabel: 'Quitter' } }}>
          <DialogFooter showCloseButton />
        </StringsProvider>
      </StringsProvider>
    </>
  ),
};

// As a fetched dictionary may be typed: text where a function goes.
const untyped: Record<string, Record<string, string>> = {
  pagination: { pageLabel: 'Page' },
  toast: { region: 'Toasts' },
};

const blankPage = { pagination: { pageLabel: () => '' } };

// A function that returns nothing, or isn't one, leaves the outer words.
export const UnusableFunctions: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas
        .getAllByRole('link')
        .map((link) => link.getAttribute('aria-label')),
    ).toEqual(['Page 2', 'Page 2', 'Seite 2']);
  },
  render: () => {
    const link = <PaginationLink href="#2">2</PaginationLink>;
    return (
      <>
        <StringsProvider strings={blankPage}>{link}</StringsProvider>
        <StringsProvider strings={untyped}>{link}</StringsProvider>
        <StringsProvider
          strings={{ pagination: { pageLabel: (page) => `Seite ${page}` } }}
        >
          <StringsProvider strings={blankPage}>{link}</StringsProvider>
        </StringsProvider>
      </>
    );
  },
};

// Toast has no English of its own, so React Aria words the region.
export const UnusableToastRegion: Story = {
  beforeEach: resetDemoStore,
  play: async () => {
    demoStore.show('Saved', { duration: Infinity });
    await expect(
      await screen.findByRole('region', { name: '1 notification.' }),
    ).toBeInTheDocument();
  },
  render: () => (
    <StringsProvider strings={untyped}>
      <Demo />
    </StringsProvider>
  ),
};

const closeInFrench: Story['play'] = async () => {
  await expect(
    await screen.findByRole('button', { name: 'Fermer' }),
  ).toBeInTheDocument();
};

// The close button's only name; Sheet and Drawer share Dialog's.
export const DialogCloseButton: Story = {
  parameters: { docsFrame: true },
  play: closeInFrench,
  render: () => (
    <StringsProvider strings={french}>
      <DialogTrigger defaultOpen>
        <Button>Open</Button>
        <Dialog aria-label="Compte">Contenu</Dialog>
      </DialogTrigger>
    </StringsProvider>
  ),
};

export const SheetCloseButton: Story = {
  parameters: { docsFrame: true },
  play: closeInFrench,
  render: () => (
    <StringsProvider strings={french}>
      <SheetTrigger defaultOpen>
        <Button>Open</Button>
        <Sheet aria-label="Compte">Contenu</Sheet>
      </SheetTrigger>
    </StringsProvider>
  ),
};

export const DrawerCloseButton: Story = {
  parameters: { docsFrame: true },
  play: closeInFrench,
  render: () => (
    <StringsProvider strings={french}>
      <DrawerTrigger defaultOpen>
        <Button>Open</Button>
        <Drawer aria-label="Compte">Contenu</Drawer>
      </DrawerTrigger>
    </StringsProvider>
  ),
};

export const ServerRendered: Story = {
  play: async ({ canvasElement }) => {
    const app = (
      <StringsProvider strings={french}>
        <DialogFooter showCloseButton />
      </StringsProvider>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(app);
    canvasElement.append(container);
    await expect(container).toHaveTextContent('Fermer');
    const onRecoverableError = fn<(error: unknown) => void>();
    const root = hydrateRoot(container, app, { onRecoverableError });
    await waitFor(async () => {
      await expect(
        Object.keys(container.firstElementChild ?? {}),
      ).not.toHaveLength(0);
    });
    await expect(container).toHaveTextContent('Fermer');
    await expect(onRecoverableError).not.toHaveBeenCalled();
    root.unmount();
    container.remove();
  },
  render: () => <></>,
};

// A nested provider words only what it names, a blank string words nothing,
// and errors already showing follow the app's language.
export const RequiredAria: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(errorsIn(canvasElement)).toEqual([
      'Saisissez une valeur.',
      'Votre e-mail.',
      'Saisissez une valeur.',
      'Saisissez une valeur.',
      'Que cherchez-vous ?',
    ]);
    await waitFor(async () => {
      await expect(
        canvasElement.querySelector('[data-slot="form-announcer"]'),
      ).toHaveTextContent('Saisissez une valeur.');
    });
    await userEvent.click(canvas.getByRole('button', { name: 'Deutsch' }));
    await expect(errorsIn(canvasElement)).toEqual([
      'Geben Sie einen Wert ein.',
      'Votre e-mail.',
      'Geben Sie einen Wert ein.',
      'Geben Sie einen Wert ein.',
      'Que cherchez-vous ?',
    ]);
  },
  render: function Render() {
    const [strings, setStrings] = useState<PartialStrings>(french);
    return (
      <StringsProvider strings={strings}>
        <Form
          focusInvalid={false}
          onSubmit={preventSubmit}
          validationBehavior="aria"
        >
          <TextField isRequired label="Name" />
          <TextField isRequired label="Email" requiredLabel="Votre e-mail." />
          <TextField isRequired label="Phone" requiredLabel=" " />
          <StringsProvider
            strings={{
              required: { searchField: 'Que cherchez-vous ?', textField: ' ' },
            }}
          >
            <TextField isRequired label="City" />
            <SearchField isRequired label="Query" />
          </StringsProvider>
          <Button type="submit">Save</Button>
          <Button
            onPress={() => {
              setStrings(german);
            }}
          >
            Deutsch
          </Button>
        </Form>
      </StringsProvider>
    );
  },
};

const ownNames = {
  checkbox: 'checkbox',
  checkboxGroup: 'checkboxGroup',
  combobox: 'combobox',
  dateField: 'dateField',
  datePicker: 'datePicker',
  dateRangePicker: 'dateRangePicker',
  fileField: 'fileField',
  numberField: 'numberField',
  radioGroup: 'radioGroup',
  searchField: 'searchField',
  select: 'select',
  switch: 'switch',
  textField: 'textField',
  timeField: 'timeField',
} satisfies OakossUiStrings['required'];

// Several fields share an English message, so only distinct ones show which
// string each reads.
export const RequiredOwnString: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(errorsIn(canvasElement)).toEqual([
      ...Object.values(ownNames),
      'textField',
      'textField',
    ]);
  },
  render: () => (
    <StringsProvider strings={{ required: ownNames }}>
      <Form onSubmit={preventSubmit} validationBehavior="aria">
        <Checkbox isRequired>Checkbox</Checkbox>
        <CheckboxGroup isRequired label="Checkbox group">
          <CheckboxGroupItem value="one">One</CheckboxGroupItem>
        </CheckboxGroup>
        <Combobox isRequired label="Combobox">
          <ComboboxItem>One</ComboboxItem>
        </Combobox>
        <DateField isRequired label="Date field" />
        <DatePicker isRequired label="Date picker" />
        <DateRangePicker isRequired label="Date range picker" />
        <FileField isRequired label="File field" />
        <NumberField isRequired label="Number field" />
        <RadioGroup isRequired label="Radio group">
          <RadioGroupItem value="one">One</RadioGroupItem>
        </RadioGroup>
        <SearchField isRequired label="Search field" />
        <Select isRequired label="Select">
          <SelectItem>One</SelectItem>
        </Select>
        <Switch isRequired>Switch</Switch>
        <TextField isRequired label="Text field" />
        <TimeField isRequired label="Time field" />
        <TextareaField isRequired label="Textarea field" />
        <InputOTP isRequired label="Input OTP" />
        <Button type="submit">Save</Button>
      </Form>
    </StringsProvider>
  ),
};

// The browser words a native message until the app does.
export const RequiredNative: Story = {
  play: async ({ canvas, canvasElement }) => {
    const name = canvas.getByRole<HTMLInputElement>('textbox', {
      name: 'Name',
    });
    const browserMessage = name.validationMessage;
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(browserMessage).not.toBe('');
    await expect(errorsIn(canvasElement)).toEqual([
      browserMessage,
      'Saisissez une valeur.',
    ]);
  },
  render: () => (
    <Form validationBehavior="native">
      <TextField isRequired label="Name" />
      <StringsProvider strings={french}>
        <TextField isRequired label="Email" />
      </StringsProvider>
      <Button type="submit">Save</Button>
    </Form>
  ),
};
