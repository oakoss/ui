import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Key } from 'react-aria-components';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { useState } from 'react';
import { expect, userEvent, waitFor } from 'storybook/test';

const meta = { component: Form, title: 'Inputs/Form/Submit' } satisfies Meta<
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

// The form checks for a field to focus only once the errors render, so wait
// for them before giving that check its frames.
const settleErrors = async (field: HTMLElement) => {
  await waitFor(async () => {
    await expect(field).toHaveAttribute('aria-invalid', 'true');
  });
  await settle();
};

const server: { setErrors?: (errors: Record<string, string>) => void } = {};

// Errors that arrive after a submit, such as a server's, take focus, even
// after a client error took it; errors that arrive without a submit, or after
// the user has pressed a key, don't.
export const ServerErrors: Story = {
  play: async ({ canvas }) => {
    const name = canvas.getByRole('textbox', { name: 'Name' });
    const fruit = canvas.getByRole('button', { name: /Fruit/u });
    const save = canvas.getByRole('button', { name: 'Save' });
    server.setErrors?.({ name: 'Name taken.' });
    await settleErrors(name);
    await expect(name).not.toHaveFocus();
    server.setErrors?.({});
    await userEvent.click(save);
    await waitFor(async () => {
      await expect(fruit).toHaveFocus();
    });
    await userEvent.tab();
    server.setErrors?.({ name: 'Name taken.' });
    await settleErrors(name);
    await expect(save).toHaveFocus();
    server.setErrors?.({});
    await userEvent.click(save);
    await waitFor(async () => {
      await expect(fruit).toHaveFocus();
    });
    await userEvent.click(canvas.getByText('Notes'));
    server.setErrors?.({ name: 'Name taken.' });
    await settleErrors(name);
    await expect(name).not.toHaveFocus();
    server.setErrors?.({});
    await userEvent.click(save);
    await waitFor(async () => {
      await expect(fruit).toHaveFocus();
    });
    // A modifier alone, as in a screen reader's command, isn't a press.
    await userEvent.keyboard('{Shift}');
    server.setErrors?.({ name: 'Name taken.' });
    await waitFor(async () => {
      await expect(name).toHaveFocus();
    });
  },
  render: function Render() {
    const [errors, setErrors] = useState<Record<string, string>>({});
    server.setErrors = setErrors;
    return (
      <Form
        onSubmit={preventSubmit}
        validationBehavior="aria"
        validationErrors={errors}
      >
        <TextField defaultValue="Ada" label="Name" name="name" />
        <Select isRequired label="Fruit">
          <SelectItem id="apple">Apple</SelectItem>
        </Select>
        <Button type="submit">Save</Button>
        <p>Notes</p>
      </Form>
    );
  },
};

// A form library's errors come a moment after the submit.
export const LateErrors: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(
        canvas.getByRole('textbox', { name: 'Email' }),
      ).toHaveFocus();
    });
  },
  render: function Render() {
    const [isInvalid, setIsInvalid] = useState(false);
    return (
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          setTimeout(() => {
            setIsInvalid(true);
          }, 100);
        }}
        validationBehavior="aria"
      >
        <TextField
          errorMessage="Enter an email."
          isInvalid={isInvalid}
          label="Email"
        />
        <Button type="submit">Save</Button>
      </Form>
    );
  },
};

const seen: { form?: HTMLFormElement | null } = {};

// A function ref is new on every render; the submit's own re-render mustn't
// restart the watch before the errors arrive.
export const FunctionRef: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      await expect(
        canvas.getByRole('textbox', { name: 'Email' }),
      ).toHaveFocus();
    });
    await expect(seen.form).toBe(canvasElement.querySelector('form'));
  },
  render: function Render() {
    const [attempts, setAttempts] = useState(0);
    const [isInvalid, setIsInvalid] = useState(false);
    return (
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          setAttempts((count) => count + 1);
          setTimeout(() => {
            setIsInvalid(true);
          }, 100);
        }}
        ref={(element) => {
          seen.form = element;
        }}
        validationBehavior="aria"
      >
        <TextField
          errorMessage="Enter an email."
          isInvalid={isInvalid}
          label="Email"
        />
        <Button type="submit">Save</Button>
        <p>Attempts {attempts}</p>
      </Form>
    );
  },
};

const handled: { count: number; finish?: () => void } = { count: 0 };

// The same holds for a form handled by onSubmit that passes isPending, which
// its plain submit Button follows. The blocked submit is no attempt either: an emptied required field stays
// unflagged, and focus stays where the user is, off the invalid Code.
export const NoSubmitWhilePendingHandler: Story = {
  play: async ({ canvas, canvasElement }) => {
    handled.count = 0;
    const name = canvas.getByRole('textbox', { name: 'Name' });
    const save = canvas.getByRole('button', { name: /^Save/u });
    await userEvent.click(save);
    await waitFor(async () => {
      await expect(save).toHaveAttribute('data-pending');
    });
    const form = canvasElement.querySelector('form');
    const prevented: boolean[] = [];
    // Capture, after Form's own listener: the block stops bubble listeners.
    form?.addEventListener(
      'submit',
      (event) => {
        prevented.push(event.defaultPrevented);
      },
      { capture: true },
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Clear fruit' }));
    await userEvent.click(name);
    // Two text inputs block Enter's implicit submit, so submit from script.
    form?.requestSubmit();
    await settle();
    await expect(prevented).toEqual([true]);
    await expect(
      canvasElement.querySelector('[data-slot="select"]'),
    ).not.toHaveAttribute('data-invalid');
    await expect(name).toHaveFocus();
    handled.finish?.();
    await waitFor(async () => {
      await expect(save).not.toHaveAttribute('data-pending');
    });
    await expect(handled.count).toBe(1);
  },
  render: function Render() {
    const [isPending, setIsPending] = useState(false);
    const [fruit, setFruit] = useState<Key | null>('apple');
    return (
      <Form
        isPending={isPending}
        onSubmit={(event) => {
          event.preventDefault();
          handled.count += 1;
          setIsPending(true);
          handled.finish = () => {
            setIsPending(false);
          };
        }}
        validationBehavior="aria"
      >
        <TextField errorMessage="Enter a code." isInvalid label="Code" />
        <TextField defaultValue="Ada" label="Name" name="name" />
        <Select isRequired label="Fruit" onChange={setFruit} value={fruit}>
          <SelectItem id="apple">Apple</SelectItem>
        </Select>
        <Button
          onPress={() => {
            setFruit(null);
          }}
          variant="outline"
        >
          Clear fruit
        </Button>
        <Button type="submit">Save</Button>
      </Form>
    );
  },
};

const runningAction: { count: number; finish?: () => void } = { count: 0 };

// A pending submit button turns into a plain button, so Enter in a lone text
// field would submit again; the form waits for the first submit instead, one
// sent from script included.
export const NoSubmitWhilePending: Story = {
  play: async ({ canvas, canvasElement }) => {
    runningAction.count = 0;
    const save = canvas.getByRole('button', { name: /^Save/u });
    canvasElement.querySelector('form')?.requestSubmit();
    await waitFor(async () => {
      await expect(save).toHaveAttribute('data-pending');
    });
    await userEvent.click(canvas.getByRole('textbox', { name: 'Name' }));
    await userEvent.keyboard('{Enter}');
    runningAction.finish?.();
    await waitFor(async () => {
      await expect(save).not.toHaveAttribute('data-pending');
    });
    await expect(runningAction.count).toBe(1);
  },
  render: () => (
    <Form
      action={() => {
        runningAction.count += 1;
        const { promise, resolve } = Promise.withResolvers<undefined>();
        runningAction.finish = () => {
          resolve(undefined);
        };
        return promise;
      }}
    >
      <TextField defaultValue="Ada" label="Name" name="name" />
      <Button type="submit">Save</Button>
    </Form>
  ),
};
