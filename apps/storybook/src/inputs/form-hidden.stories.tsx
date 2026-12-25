import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Field, FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import {
  Form,
  type FormProps,
  useFocusInvalid,
} from '@oakoss/ui/components/ui/inputs/form';
import {
  NativeSelect,
  NativeSelectOption,
} from '@oakoss/ui/components/ui/inputs/native-select';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@oakoss/ui/components/ui/layout/accordion';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@oakoss/ui/components/ui/layout/collapsible';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@oakoss/ui/components/ui/navigation/tabs';
import { useRef, useState } from 'react';
import { expect, fn, userEvent, waitFor, type within } from 'storybook/test';

import { part } from '#/helpers/parts';

import { Ticker } from './form-demo';

type Canvas = ReturnType<typeof within>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

// City sits two closed sections deep, above the visible Email.
function Address({ children, ...props }: FormProps) {
  return (
    <Form onSubmit={preventSubmit} {...props}>
      <Accordion>
        <AccordionItem id="address">
          <AccordionTrigger>Address</AccordionTrigger>
          <AccordionContent>
            <div className="h-screen" />
            <div className="h-screen" />
            <Collapsible>
              <CollapsibleTrigger>More</CollapsibleTrigger>
              <CollapsibleContent>
                <TextField isRequired label="City" name="city" />
              </CollapsibleContent>
            </Collapsible>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      <TextField isRequired label="Email" name="email" />
      {typeof children === 'function' ? null : children}
      <Button type="submit">Save</Button>
    </Form>
  );
}

const meta = {
  args: { validationBehavior: 'native' },
  component: Address,
  title: 'Inputs/Form hidden errors',
} satisfies Meta<typeof Address>;

export default meta;

type Story = StoryObj<typeof meta>;

// Time for a section that shouldn't open, or an error that shouldn't be read,
// to do so.
const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 400);
  });

const save = (canvas: Canvas) =>
  userEvent.click(canvas.getByRole('button', { name: 'Save' }));

const expanded = (canvas: Canvas, name: string) =>
  canvas.getByRole('button', { name }).getAttribute('aria-expanded');

const spoken = () =>
  [...part('form-announcer').children].map((line) => line.textContent);

// The first invalid field in page order opens the sections around it, takes
// focus and scrolls into view once they've opened.
export const OpensSections: Story = {
  play: async ({ canvas }) => {
    await save(canvas);
    const city = await canvas.findByRole('textbox', { name: /^City/u });
    await waitFor(() => expect(city).toHaveFocus());
    await expect(expanded(canvas, 'Address')).toBe('true');
    await expect(expanded(canvas, 'More')).toBe('true');
    await settle();
    await expect(city).toHaveFocus();
    const { bottom, top } = city.getBoundingClientRect();
    await expect(top).toBeGreaterThanOrEqual(0);
    await expect(bottom).toBeLessThanOrEqual(window.innerHeight);
    await expect(spoken()).toEqual([]);
  },
};

// Errors a form library sets a moment after the submit open one too, and are
// focused without being read out as well, while the page changes every frame
// and the app takes a moment to open the section.
export const OpensForLateErrors: Story = {
  play: async ({ canvas }) => {
    for (const delay of ['10', '100']) {
      await userEvent.click(canvas.getByRole('button', { name: delay }));
      const city = await canvas.findByRole('textbox', { name: 'City' });
      await waitFor(() => expect(city).toHaveFocus());
      await settle();
      await expect(spoken()).toEqual([]);
      await userEvent.click(canvas.getByRole('button', { name: 'Address' }));
      await settle();
    }
  },
  render: function Render() {
    const [isInvalid, setIsInvalid] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const delayRef = useRef(0);
    return (
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          setIsInvalid(false);
          setTimeout(() => setIsInvalid(true), delayRef.current);
        }}
        validationBehavior="aria"
      >
        <Ticker />
        <Collapsible
          isExpanded={isExpanded}
          onExpandedChange={(next) => {
            setTimeout(() => setIsExpanded(next), 50);
          }}
        >
          <CollapsibleTrigger>Address</CollapsibleTrigger>
          <CollapsibleContent>
            <TextField
              errorMessage="Not served."
              isInvalid={isInvalid}
              label="City"
            />
          </CollapsibleContent>
        </Collapsible>
        <TextField errorMessage="Taken." isInvalid={isInvalid} label="Email" />
        {[10, 100].map((each) => (
          <Button
            key={each}
            onPress={() => {
              delayRef.current = each;
            }}
            type="submit"
          >
            {String(each)}
          </Button>
        ))}
      </Form>
    );
  },
};

const refused = fn<(isExpanded: boolean) => void>();

// An app can keep a section closed. It's asked once for each submit, and the
// error is read out.
export const RefusesToOpen: Story = {
  play: async ({ canvas }) => {
    refused.mockClear();
    for (const count of [1, 2]) {
      await save(canvas);
      await waitFor(() => expect(spoken()).toEqual(['City', 'Enter a value.']));
      await settle();
      await expect(refused).toHaveBeenCalledTimes(count);
      part('form-announcer').replaceChildren();
    }
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <Collapsible isExpanded={false} onExpandedChange={refused}>
        <CollapsibleTrigger>Address</CollapsibleTrigger>
        <CollapsibleContent>
          <TextField isRequired label="City" />
          <TextField isRequired label="Street" />
        </CollapsibleContent>
      </Collapsible>
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// An app's own form, with nowhere to read an error out, goes on to the next
// field when a section stays closed.
export const OwnFormPastRefused: Story = {
  play: async ({ canvas }) => {
    await save(canvas);
    const email = canvas.getByRole('textbox', { name: /^Email/u });
    await waitFor(() => expect(email).toHaveFocus());
  },
  render: function Render() {
    const ref = useRef<HTMLFormElement>(null);
    useFocusInvalid(ref);
    return (
      <form noValidate onSubmit={preventSubmit} ref={ref}>
        <Collapsible isExpanded={false}>
          <CollapsibleTrigger>Address</CollapsibleTrigger>
          <CollapsibleContent>
            <TextField isInvalid label="City" />
          </CollapsibleContent>
        </Collapsible>
        <TextField isInvalid label="Email" />
        <Button type="submit">Save</Button>
      </form>
    );
  },
};

// A section still closing when the user submits opens again once it has, along
// with a closed one inside it.
export const OpensClosingSection: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Address' }));
    await settle();
    await userEvent.click(canvas.getByRole('button', { name: 'Address' }));
    await save(canvas);
    await settle();
    await waitFor(() =>
      expect(canvas.getByRole('textbox', { name: /^City/u })).toHaveFocus(),
    );
    await expect(expanded(canvas, 'More')).toBe('true');
  },
};

// Under native validation, Form goes by what the browser found invalid: a
// field keeps an old error until its value next commits, and NativeSelect and
// a plain input carry no mark. A field outside the form joins it by id, and
// another form's stays out of it.
export const NativeInvalid: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const name = canvas.getByRole('textbox', { name: /^Name/u });
    await waitFor(() => expect(name).toHaveFocus());
    await userEvent.click(canvas.getByRole('button', { name: 'Fill name' }));
    await save(canvas);
    const country = await canvas.findByRole('combobox', { name: /^Country/u });
    await waitFor(() => expect(country).toHaveFocus());
    await userEvent.selectOptions(country, 'fr');
    await save(canvas);
    const code = await canvas.findByRole('textbox', { name: /^Code/u });
    await waitFor(() => expect(code).toHaveFocus());
    await expect(expanded(canvas, 'Outside')).toBe('true');
  },
  render: function Render() {
    const [name, setName] = useState('');
    return (
      <>
        <Form id="form-native" onSubmit={preventSubmit}>
          <TextField isRequired label="Name" onChange={setName} value={name} />
          <Collapsible>
            <CollapsibleTrigger>More</CollapsibleTrigger>
            <CollapsibleContent>
              <NativeSelect label="Country" required>
                <NativeSelectOption value="">Pick one</NativeSelectOption>
                <NativeSelectOption value="fr">France</NativeSelectOption>
              </NativeSelect>
            </CollapsibleContent>
          </Collapsible>
          <Button onPress={() => setName('Ada')}>Fill name</Button>
          <Button type="submit">Save</Button>
        </Form>
        <Collapsible>
          <CollapsibleTrigger>Outside</CollapsibleTrigger>
          <CollapsibleContent>
            <TextField form="form-native" isRequired label="Code" />
          </CollapsibleContent>
        </Collapsible>
        <Form>
          <TextField isRequired label="Other" />
        </Form>
      </>
    );
  },
};

// An app that handles the errors itself keeps its sections as they are, and
// the first error is read out, hidden or not.
export const LeavesSections: Story = {
  args: { focusInvalid: false },
  play: async ({ canvas }) => {
    await save(canvas);
    await waitFor(() => expect(spoken()).toEqual(['City', expect.any(String)]));
    await expect(expanded(canvas, 'Address')).toBe('false');
  },
};

// It can handle just one, and Form goes to the next.
export const LeavesPrevented: Story = {
  args: {
    onInvalid: (event) => {
      if (
        event.target instanceof HTMLInputElement &&
        event.target.name === 'city'
      )
        event.preventDefault();
    },
  },
  play: async ({ canvas }) => {
    await save(canvas);
    const email = canvas.getByRole('textbox', { name: /^Email/u });
    await waitFor(() => expect(email).toHaveFocus());
    await settle();
    await expect(expanded(canvas, 'Address')).toBe('false');
    await expect(spoken()).toEqual([]);
  },
};

// A tab that isn't selected but stays mounted is selected, then the section
// inside it opens.
export const OpensTab: Story = {
  play: async ({ canvas }) => {
    await save(canvas);
    const card = await canvas.findByRole('textbox', { name: /^Card/u });
    await waitFor(() => expect(card).toHaveFocus());
    await expect(canvas.getByRole('tab', { name: 'Billing' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await settle();
    await expect(spoken()).toEqual([]);
  },
  render: () => (
    <Form onSubmit={preventSubmit}>
      <Tabs>
        <TabsList aria-label="Settings">
          <TabsTrigger id="profile">Profile</TabsTrigger>
          <TabsTrigger id="billing">Billing</TabsTrigger>
        </TabsList>
        <TabsContent id="profile" shouldForceMount>
          <TextField label="Name" name="name" />
        </TabsContent>
        <TabsContent id="billing" shouldForceMount>
          <Collapsible>
            <CollapsibleTrigger>Card</CollapsibleTrigger>
            <CollapsibleContent>
              <TextField isRequired label="Card number" name="card" />
            </CollapsibleContent>
          </Collapsible>
        </TabsContent>
      </Tabs>
      <TextField isRequired label="Email" name="email" />
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// Form can't show Country, inside an inert part of the page, so its section
// stays closed too.
function Unopenable({ hasEmail }: { hasEmail: boolean }) {
  return (
    <Form onSubmit={preventSubmit}>
      <div inert>
        <Collapsible>
          <CollapsibleTrigger>Address</CollapsibleTrigger>
          <CollapsibleContent>
            <Field>
              <FieldLabel htmlFor="country">Country</FieldLabel>
              <NativeSelect id="country" required>
                <NativeSelectOption value="">Pick one</NativeSelectOption>
              </NativeSelect>
            </Field>
          </CollapsibleContent>
        </Collapsible>
      </div>
      {hasEmail ? <TextField isRequired label="Email" name="email" /> : null}
      <Button type="submit">Save</Button>
    </Form>
  );
}

// It's read out only when no other field can take focus, with the browser's
// message where the field shows none of its own.
export const ReadsUnopenable: Story = {
  play: async ({ canvas }) => {
    await save(canvas);
    await waitFor(() =>
      expect(spoken()).toEqual(['Country', expect.any(String)]),
    );
  },
  render: () => <Unopenable hasEmail={false} />,
};

export const SkipsUnopenable: Story = {
  play: async ({ canvas }) => {
    await save(canvas);
    const email = canvas.getByRole('textbox', { name: /^Email/u });
    await waitFor(() => expect(email).toHaveFocus());
    await settle();
    await expect(spoken()).toEqual([]);
    await expect(part('collapsible-trigger')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  },
  render: () => <Unopenable hasEmail />,
};
