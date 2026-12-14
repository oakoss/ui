import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { DateField } from '@oakoss/ui/components/ui/inputs/date-field';
import {
  FieldGroup,
  FieldLegend,
  FieldSet,
} from '@oakoss/ui/components/ui/inputs/field';
import { Form, FormActions } from '@oakoss/ui/components/ui/inputs/form';
import {
  RadioGroup,
  RadioGroupItem,
} from '@oakoss/ui/components/ui/inputs/radio-group';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { useState } from 'react';
import { Form as AriaForm } from 'react-aria-components';
import { expect, userEvent, waitFor } from 'storybook/test';

const meta = { component: Form, title: 'Inputs/Form' } satisfies Meta<
  typeof Form
>;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

const nextFrame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });

// Waits past the frame the form checks in, so a focus that shouldn't happen
// has had its chance.
const settle = async () => {
  await nextFrame();
  await nextFrame();
};

export const Layout: Story = {
  render: () => (
    <Form className="w-96" onSubmit={preventSubmit}>
      <FieldSet>
        <FieldLegend>Contact</FieldLegend>
        <FieldGroup>
          <TextField isRequired label="Name" name="name" />
          <TextField label="Email" name="email" type="email" />
        </FieldGroup>
      </FieldSet>
      <FormActions>
        <Button type="submit">Save</Button>
        <Button variant="outline">Cancel</Button>
      </FormActions>
    </Form>
  ),
};

// Under aria validation the submit goes through, and the first invalid field
// takes focus with a visible ring, the trigger for a Select.
export const FocusesFirstInvalid: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const trigger = canvas.getByRole('button', { name: /Fruit/u });
    await waitFor(async () => {
      await expect(trigger).toHaveFocus();
    });
    await expect(trigger).toHaveAttribute('data-focus-visible');
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <TextField defaultValue="Ada" isRequired label="Name" />
      <Select isRequired label="Fruit">
        <SelectItem id="apple">Apple</SelectItem>
      </Select>
      <DateField isRequired label="Birthday" />
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// A field off screen scrolls into view with its label as well as its control.
export const ScrollsIntoView: Story = {
  play: async ({ canvas, canvasElement }) => {
    window.scrollTo(0, document.body.scrollHeight);
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    const trigger = canvas.getByRole('button', { name: /Fruit/u });
    await waitFor(async () => {
      await expect(trigger).toHaveFocus();
    });
    const field = canvasElement.querySelector('[data-slot="select"]');
    await expect(field?.getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
    window.scrollTo(0, 0);
  },
  render: () => (
    <Form onSubmit={preventSubmit} validationBehavior="aria">
      <Select isRequired label="Fruit">
        <SelectItem id="apple">Apple</SelectItem>
      </Select>
      <div className="h-screen" />
      <Button type="submit">Save</Button>
    </Form>
  ),
};

// A date takes focus at its first empty segment, and a radio group at its
// checked radio.
export const FocusTargets: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [month, day] = canvasElement.querySelectorAll('[role="spinbutton"]');
    if (!month || !day) throw new Error('No segments');
    await userEvent.click(month);
    await userEvent.keyboard('4');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(day).toHaveFocus();
    });
    await userEvent.click(canvas.getByRole('button', { name: 'Hide date' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(canvas.getByRole('radio', { name: 'Large' })).toHaveFocus();
    });
  },
  render: function Render() {
    const [hasDate, setHasDate] = useState(true);
    return (
      <Form onSubmit={preventSubmit} validationBehavior="aria">
        {hasDate ? <DateField isRequired label="Birthday" /> : null}
        <RadioGroup
          defaultValue="large"
          label="Size"
          validate={() => 'Pick another size.'}
        >
          <RadioGroupItem value="small">Small</RadioGroupItem>
          <RadioGroupItem value="large">Large</RadioGroupItem>
        </RadioGroup>
        <FormActions>
          <Button type="submit">Save</Button>
          <Button
            onPress={() => {
              setHasDate(false);
            }}
            variant="outline"
          >
            Hide date
          </Button>
        </FormActions>
      </Form>
    );
  },
};

// A hidden, inert or invisible invalid field and another form's are skipped, and a field joined to
// the form by id counts in document order.
export const HiddenAndOwned: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(
        canvas.getByRole('button', { name: /Outside/u }),
      ).toHaveFocus();
    });
  },
  render: () => (
    <div className="flex flex-col gap-4">
      <Form validationBehavior="aria">
        <TextField errorMessage="Enter a code." isInvalid label="Other" />
      </Form>
      <Form id="form-owned" onSubmit={preventSubmit} validationBehavior="aria">
        <div hidden>
          <Select isRequired label="Hidden">
            <SelectItem id="apple">Apple</SelectItem>
          </Select>
        </div>
        <div inert>
          <Select isRequired label="Inert">
            <SelectItem id="apple">Apple</SelectItem>
          </Select>
        </div>
        <div className="invisible">
          <Select isRequired label="Invisible">
            <SelectItem id="apple">Apple</SelectItem>
          </Select>
        </div>
        <Button type="submit">Save</Button>
      </Form>
      <Select
        form="form-owned"
        isRequired
        label="Outside"
        validationBehavior="aria"
      >
        <SelectItem id="apple">Apple</SelectItem>
      </Select>
    </div>
  ),
};

// Neither a Save draft submit nor a form with focusInvalid off moves focus.
export const NoFocus: Story = {
  play: async ({ canvas }) => {
    for (const name of ['Save draft', 'Save unfocused']) {
      const button = canvas.getByRole('button', { name });
      await userEvent.click(button);
      await settle();
      await expect(button).toHaveFocus();
    }
  },
  render: () => (
    <div className="flex flex-col gap-4">
      <Form onSubmit={preventSubmit} validationBehavior="aria">
        <TextField errorMessage="Enter a code." isInvalid label="Code" />
        <Button formNoValidate type="submit">
          Save draft
        </Button>
      </Form>
      <Form
        focusInvalid={false}
        onSubmit={preventSubmit}
        validationBehavior="aria"
      >
        <TextField errorMessage="Enter a color." isInvalid label="Color" />
        <Button type="submit">Save unfocused</Button>
      </Form>
    </div>
  ),
};

const unrelated = { submits: 0 };

// A pending control that didn't submit the form blocks nothing, in Form or in
// any other form: the submit goes through and is an attempt.
export const UnrelatedPending: Story = {
  play: async ({ canvas, canvasElement }) => {
    unrelated.submits = 0;
    const [ours, other] = canvasElement.querySelectorAll(
      '[data-slot="select"]',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Save ours' }));
    await waitFor(async () => {
      await expect(
        canvas.getByRole('button', { name: /Fruit/u }),
      ).toHaveFocus();
    });
    await expect(ours).toHaveAttribute('data-invalid', 'true');
    await expect(unrelated.submits).toBe(1);
    await userEvent.click(canvas.getByRole('button', { name: 'Save other' }));
    await expect(other).toHaveAttribute('data-invalid', 'true');
  },
  render: () => (
    <div className="flex flex-col gap-4">
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          unrelated.submits += 1;
        }}
        validationBehavior="aria"
      >
        <Select isRequired label="Fruit">
          <SelectItem id="apple">Apple</SelectItem>
        </Select>
        <Button isPending variant="outline">
          Upload
        </Button>
        <Button type="submit">Save ours</Button>
      </Form>
      <AriaForm onSubmit={preventSubmit} validationBehavior="aria">
        <Select isRequired label="Color">
          <SelectItem id="red">Red</SelectItem>
        </Select>
        <Button isPending variant="outline">
          Upload
        </Button>
        <Button type="submit">Save other</Button>
      </AriaForm>
    </div>
  ),
};
