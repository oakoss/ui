import type { Meta, StoryObj } from '@storybook/react-vite';

import { parseDate } from '@internationalized/date';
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
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { NativeSelect } from '@oakoss/ui/components/ui/inputs/native-select';
import {
  RadioGroup,
  RadioGroupItem,
} from '@oakoss/ui/components/ui/inputs/radio-group';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { type ReactNode, useState } from 'react';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import { clickReal } from '#/helpers/pointer';

import { Ticker } from './form-demo';

const meta = { title: 'Inputs/Form announcer' } satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

// Time for a render, and an announcement it prompts, to land.
const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 200);
  });

const tooShort = (value: string) => (value.length < 3 ? 'Too short.' : null);

function regionOf(canvasElement: HTMLElement) {
  const region = canvasElement.querySelector('[data-slot="form-announcer"]');
  if (!region) throw new Error('No region');
  return region;
}

const linesOf = (region: Element) =>
  [...region.children].map((line) => line.textContent);

// Form announces an error that shows once focus has left its field, with the
// field's label and without its asterisk; one a submit shows, or one shown while
// the field has focus, it doesn't.
export const Announced: Story = {
  play: async ({ canvas, canvasElement }) => {
    const region = regionOf(canvasElement);
    await expect(region).toHaveAttribute('aria-live', 'polite');
    await userEvent.type(canvas.getByRole('textbox', { name: 'Live' }), 'a');
    await userEvent.tab();
    await settle();
    await expect(region).toBeEmptyDOMElement();
    await userEvent.type(canvas.getByRole('textbox', { name: /^Name/u }), 'a');
    await userEvent.tab();
    await waitFor(async () => {
      await expect(linesOf(region)).toEqual(['Name', 'Too short.']);
    });
    region.replaceChildren();
    await clickReal(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(canvas.getByRole('textbox', { name: 'Live' })).toHaveFocus();
    });
    await settle();
    await expect(region).toBeEmptyDOMElement();
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <TextField
        errorTiming="change"
        label="Live"
        validate={(value) => (value === '' ? null : tooShort(value))}
      />
      <TextField isRequired label="Name" validate={tooShort} />
      <TextField label="Untouched" validate={tooShort} />
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// A field that turns invalid after a submit, while focus is elsewhere, is
// announced again once the user has pressed something.
export const AfterSubmit: Story = {
  play: async ({ canvas, canvasElement }) => {
    const region = regionOf(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(canvas.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    });
    await userEvent.click(canvas.getByRole('button', { name: /Calendar/u }));
    await userEvent.click(
      await screen.findByRole('button', { name: /January 5, 2026/u }),
    );
    await waitFor(async () => {
      await expect(linesOf(region)).toEqual(['Due', 'Not the fifth.']);
    });
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <TextField label="Name" validate={tooShort} />
      <DatePicker
        defaultValue={parseDate('2026-01-10')}
        label="Due"
        validate={(date) => (date.day === 5 ? 'Not the fifth.' : null)}
      />
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// Without focusInvalid, a submit announces an error already showing before it,
// and one that arrives later from the server, while the page changes every
// frame.
export const WithoutFocusShownOrLate: Story = {
  play: async ({ canvas, canvasElement }) => {
    const region = regionOf(canvasElement);
    await userEvent.type(canvas.getByRole('textbox', { name: 'Code' }), 'a');
    await settle();
    await expect(region).toBeEmptyDOMElement();
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(linesOf(region)).toEqual(['Code', 'Too short.']);
    });
    await userEvent.type(canvas.getByRole('textbox', { name: 'Code' }), 'bc');
    region.replaceChildren();
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(linesOf(region)).toEqual(['Email', 'Taken.']);
    });
  },
  render: function Render() {
    const [errors, setErrors] = useState({});
    return (
      <Form
        focusInvalid={false}
        onSubmit={(event) => {
          event.preventDefault();
          setTimeout(() => {
            setErrors({ email: 'Taken.' });
          }, 300);
        }}
        validationBehavior="aria"
        validationErrors={errors}
      >
        <Ticker />
        <TextField
          errorTiming="change"
          label="Code"
          validate={(value) => (value === '' ? null : tooShort(value))}
        />
        <TextField label="Email" name="email" />
        <Button type="submit">Save</Button>
      </Form>
    );
  },
};

// Without focusInvalid, a submit announces one error: the first shown, in page
// order, and not a server's that arrives after it.
export const WithoutFocusOnce: Story = {
  play: async ({ canvas, canvasElement }) => {
    const region = regionOf(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(linesOf(region)).toEqual(['Nickname', 'Too short.']);
    });
    await waitFor(async () => {
      await expect(
        canvas.getByRole('textbox', { name: 'Email' }),
      ).toBeInvalid();
    });
    await settle();
    await expect(linesOf(region)).toEqual(['Nickname', 'Too short.']);
  },
  render: function Render() {
    const [errors, setErrors] = useState({});
    return (
      <Form
        focusInvalid={false}
        onSubmit={(event) => {
          event.preventDefault();
          setTimeout(() => {
            setErrors({ email: 'Taken.' });
          }, 50);
        }}
        validationBehavior="aria"
        validationErrors={errors}
      >
        <TextField label="Email" name="email" />
        <TextField label="Nickname" validate={tooShort} />
        <Button type="submit">Save</Button>
      </Form>
    );
  },
};

const validation = { isInvalid: true, validationBehavior: 'aria' } as const;

// Each field is read out by its label or aria-label, not by a named control
// beside its own or a named link in its label.
const named: Record<string, ReactNode> = {
  'Accept terms': (
    <Checkbox isRequired validationBehavior="aria">
      Accept{' '}
      <a aria-label="Terms, opens in a new tab" href="#terms">
        terms
      </a>
    </Checkbox>
  ),
  'Checkbox, aria': (
    <Checkbox
      aria-label="Checkbox, aria"
      isRequired
      validationBehavior="aria"
    />
  ),
  'Checkbox group': (
    <CheckboxGroup aria-label="Checkbox group" {...validation}>
      <CheckboxGroupItem value="a">One</CheckboxGroupItem>
    </CheckboxGroup>
  ),
  Combobox: (
    <Combobox label="Combobox" {...validation}>
      <ComboboxItem>One</ComboboxItem>
    </Combobox>
  ),
  Date: <DateField label="Date" {...validation} />,
  'Date range': <DateRangePicker label="Date range" {...validation} />,
  'Native select': <NativeSelect isInvalid label="Native select" />,
  Radio: (
    <RadioGroup aria-label="Radio" {...validation}>
      <RadioGroupItem value="a">One</RadioGroupItem>
    </RadioGroup>
  ),
  Text: (
    <TextField
      label="Text"
      start={<select aria-label="Currency" />}
      {...validation}
    />
  ),
  'Text, aria': (
    <TextField
      aria-label="Text, aria"
      start={<select aria-label="Currency" />}
      {...validation}
    />
  ),
};

export const WithoutFocusNames: Story = {
  play: async ({ canvas, canvasElement }) => {
    for (const name of Object.keys(named)) {
      await userEvent.click(canvas.getByRole('button', { name: 'Next' }));
      await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
      const region = regionOf(canvasElement);
      await waitFor(() => expect(linesOf(region)[0]).toBe(name));
    }
  },
  render: function Render() {
    const [index, setIndex] = useState(-1);
    return (
      <>
        <Button onPress={() => setIndex((previous) => previous + 1)}>
          Next
        </Button>
        <Form
          focusInvalid={false}
          key={index}
          onSubmit={preventSubmit}
          validationBehavior="aria"
        >
          {Object.values(named)[index]}
          <Button type="submit">Save</Button>
        </Form>
      </>
    );
  },
};

// With focusInvalid={false} nothing takes focus after a submit, so the first
// error it shows is announced, and no other before it.
export const WithoutFocus: Story = {
  play: async ({ canvas, canvasElement }) => {
    const region = regionOf(canvasElement);
    const heard: string[][] = [];
    const observer = new MutationObserver(() => {
      heard.push(linesOf(region));
    });
    observer.observe(region, { childList: true });
    await clickReal(canvas.getByRole('button', { name: 'Save' }));
    await settle();
    observer.disconnect();
    await expect(heard.filter((lines) => lines.length > 0)).toEqual([
      ['Name', 'Too short.'],
    ]);
  },
  render: () => (
    <Form
      focusInvalid={false}
      onSubmit={preventSubmit}
      validationBehavior="aria"
    >
      <TextField label="Name" validate={tooShort} />
      <TextField label="Nickname" validate={tooShort} />
      <Button type="submit">Save</Button>
    </Form>
  ),
};
