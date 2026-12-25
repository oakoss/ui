import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import {
  Popover,
  PopoverTrigger,
} from '@oakoss/ui/components/ui/overlays/popover';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

const meta = { component: Form, title: 'Inputs/Form/Pending' } satisfies Meta<
  typeof Form
>;

export default meta;

type Story = StoryObj<typeof meta>;

const nextFrame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });

const mounted = { submits: 0 };

// A form that mounts pending blocks a submit from the start.
export const MountsPending: Story = {
  play: async ({ canvas }) => {
    mounted.submits = 0;
    await userEvent.click(canvas.getByRole('textbox', { name: 'Name' }));
    await userEvent.keyboard('{Enter}');
    await nextFrame();
    await expect(mounted.submits).toBe(0);
  },
  render: () => (
    <Form
      isPending
      onSubmit={(event) => {
        event.preventDefault();
        mounted.submits += 1;
      }}
    >
      <TextField defaultValue="Ada" label="Name" name="name" />
      <Button type="submit">Save</Button>
    </Form>
  ),
};

const overlay: { finish?: () => void; innerSubmits: number } = {
  innerSubmits: 0,
};

// While a form's action runs, the forms in an overlay opened from inside it
// stay their own: a plain form's submit Button and a nested Form are idle, and
// the nested Form submits.
export const OverlayFormsStayTheirOwn: Story = {
  parameters: { docsFrame: true },
  play: async ({ canvasElement }) => {
    overlay.innerSubmits = 0;
    canvasElement.querySelector('form')?.requestSubmit();
    await waitFor(async () => {
      await expect(
        screen.getByRole('button', { name: /^Save outer/u }),
      ).toHaveAttribute('data-pending');
    });
    const apply = await screen.findByRole('button', { name: 'Apply' });
    const inner = screen.getByRole('button', { name: 'Save inner' });
    await expect(apply).not.toHaveAttribute('data-pending');
    await expect(inner).not.toHaveAttribute('data-pending');
    await userEvent.click(inner);
    await expect(overlay.innerSubmits).toBe(1);
    overlay.finish?.();
  },
  render: () => (
    <Form
      action={() => {
        const { promise, resolve } = Promise.withResolvers<undefined>();
        overlay.finish = () => {
          resolve(undefined);
        };
        return promise;
      }}
    >
      <PopoverTrigger defaultOpen>
        <Button variant="outline">Options</Button>
        <Popover aria-label="Options">
          <form
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            <Button type="submit">Apply</Button>
          </form>
          <Form
            onSubmit={(event) => {
              event.preventDefault();
              overlay.innerSubmits += 1;
            }}
          >
            <Button type="submit">Save inner</Button>
          </Form>
        </Popover>
      </PopoverTrigger>
      <Button type="submit">Save outer</Button>
    </Form>
  ),
};
