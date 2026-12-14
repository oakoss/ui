import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import {
  RadioGroup,
  RadioGroupItem,
} from '@oakoss/ui/components/ui/inputs/radio-group';
import {
  TextareaField,
  TextField,
} from '@oakoss/ui/components/ui/inputs/text-field';
import { useState } from 'react';
import { expect, userEvent, waitFor } from 'storybook/test';

const meta = { component: Form, title: 'Inputs/Form/Targets' } satisfies Meta<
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

const settle = async () => {
  await nextFrame();
  await nextFrame();
};

// A textarea joined to the form by id counts, and a checked radio that is
// disabled gives way to the first enabled one.
export const OwnedAndDisabled: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(canvas.getByRole('radio', { name: 'Small' })).toHaveFocus();
    });
    await userEvent.click(canvas.getByRole('button', { name: 'Send' }));
    await waitFor(async () => {
      await expect(canvas.getByRole('textbox', { name: 'Note' })).toHaveFocus();
    });
  },
  render: () => (
    <div className="flex flex-col gap-4">
      <Form onSubmit={preventSubmit} validationBehavior="aria">
        <RadioGroup
          defaultValue="large"
          label="Size"
          validate={() => 'Pick another size.'}
        >
          <RadioGroupItem value="small">Small</RadioGroupItem>
          <RadioGroupItem isDisabled value="large">
            Large
          </RadioGroupItem>
        </RadioGroup>
        <Button type="submit">Save</Button>
      </Form>
      <Form id="form-note" onSubmit={preventSubmit} validationBehavior="aria">
        <Button type="submit">Send</Button>
      </Form>
      <TextareaField
        errorMessage="Add a note."
        form="form-note"
        isInvalid
        label="Note"
      />
    </div>
  ),
};

const page: { rerender?: () => void; setLate?: (isInvalid: boolean) => void } =
  {};

// Once focus lands, the form waits for the next submit: neither a field
// turning invalid later nor a re-render with an inline errors object moves it.
export const NoRefocusWithoutSubmit: Story = {
  play: async ({ canvas }) => {
    const name = canvas.getByRole('textbox', { name: 'Name' });
    const save = canvas.getByRole('button', { name: 'Save' });
    await userEvent.click(save);
    await waitFor(async () => {
      await expect(name).toHaveFocus();
    });
    save.focus();
    page.rerender?.();
    await settle();
    await expect(save).toHaveFocus();
    page.setLate?.(true);
    await settle();
    await expect(save).toHaveFocus();
  },
  render: function Render() {
    const [count, setCount] = useState(0);
    const [isLate, setIsLate] = useState(false);
    page.rerender = () => {
      setCount((count) => count + 1);
    };
    page.setLate = setIsLate;
    return (
      <Form
        onSubmit={preventSubmit}
        validationBehavior="aria"
        validationErrors={{ name: 'Name taken.' }}
      >
        <TextField defaultValue="Ada" label="Name" name="name" />
        <TextField errorMessage="Too late." isInvalid={isLate} label="Late" />
        <Button type="submit">Save</Button>
        <p>Renders {count}</p>
      </Form>
    );
  },
};
