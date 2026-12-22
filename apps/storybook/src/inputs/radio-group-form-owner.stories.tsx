import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  RadioGroup,
  RadioGroupItem,
} from '@oakoss/ui/components/ui/inputs/radio-group';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { expect, userEvent, waitFor } from 'storybook/test';

import { wait } from '#/overlays/overlay-test';

const meta = {
  args: { label: 'Plan' },
  component: RadioGroup,
  title: 'Inputs/RadioGroup/Form owner',
} satisfies Meta<typeof RadioGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

const preventSubmit = (event: { preventDefault: () => void }) => {
  event.preventDefault();
};

// A form-associated custom element that's always missing its value.
class MissingControl extends HTMLElement {
  static formAssociated = true;
  internals = this.attachInternals();
  connectedCallback() {
    this.internals.setValidity({ valueMissing: true }, 'Missing');
  }
}
if (!customElements.get('missing-control')) {
  customElements.define('missing-control', MissingControl);
}

// A group finds its form at each event, not once: one it joins by id from
// outside, one that mounts after the group, and a submit stopped by a
// control outside the form that joins it by id all count.
export const FormOwner: Story = {
  play: async ({ canvas }) => {
    const [byId, blocked, later] = canvas.getAllByRole('radiogroup');
    if (!byId || !blocked || !later) throw new Error('Missing groups');
    await userEvent.click(canvas.getByRole('button', { name: 'Send by id' }));
    await expect(byId).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Send blocked' }));
    await expect(blocked).toHaveAttribute('data-invalid', 'true');
    await expect(later).not.toHaveAttribute('data-invalid');
    await userEvent.click(canvas.getByRole('button', { name: 'Add form' }));
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Send later' }),
    );
    await expect(later).toHaveAttribute('data-invalid', 'true');
  },
  render: () => <FormOwnerDemo />,
};

function FormOwnerDemo() {
  const [hasForm, setHasForm] = useState(false);
  return (
    <div className="flex flex-col items-start gap-6">
      <form id="radio-by-id" onSubmit={preventSubmit}>
        <Button type="submit">Send by id</Button>
      </form>
      <Required form="radio-by-id" label="By id" />
      <form
        className="flex flex-col items-start gap-6"
        id="radio-blocked"
        onSubmit={preventSubmit}
      >
        <Required label="Blocked" />
        <Button type="submit">Send blocked</Button>
      </form>
      <input aria-label="Name" form="radio-blocked" required />
      <Required form="radio-later" label="Later" />
      {hasForm ? (
        <form id="radio-later" onSubmit={preventSubmit}>
          <Button type="submit">Send later</Button>
        </form>
      ) : (
        <Button onPress={() => setHasForm(true)}>Add form</Button>
      )}
    </div>
  );
}

// `matches` rather than `dataset`, which needs an `instanceof HTMLElement`
// check that fails for an element from another window.
function isInvalidIn(root: ParentNode) {
  const group = root.querySelector('[role="radiogroup"]');
  return group?.matches('[data-invalid="true"]') === true;
}

// Whatever blocks the submit, a textarea, a form-associated custom element or
// a control named `elements`, counts as an attempt; another form's reset doesn't clear the error, and an
// `invalid` outside any form doesn't flag a group outside one.
export const Controls: Story = {
  play: async ({ canvas }) => {
    const [byTextarea, byCustom, byNamed, kept, formless] =
      canvas.getAllByRole('radiogroup');
    if (!byTextarea || !byCustom || !byNamed || !kept || !formless) {
      throw new Error('Missing groups');
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Send text' }));
    await expect(byTextarea).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Send custom' }));
    await expect(byCustom).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Send named' }));
    await expect(byNamed).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Send kept' }));
    await expect(kept).toHaveAttribute('data-invalid', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Reset other' }));
    await expect(kept).toHaveAttribute('data-invalid', 'true');
    const code = canvas.getByRole('textbox', { name: 'Code' });
    if (!(code instanceof HTMLInputElement)) {
      throw new TypeError('No Code input');
    }
    code.checkValidity();
    // The flag would land in a render after the event, so wait one out.
    await wait(100);
    await expect(formless).not.toHaveAttribute('data-invalid');
  },
  render: () => <ControlsDemo />,
};

function ControlsDemo() {
  return (
    <div className="flex flex-col items-start gap-6">
      <form onSubmit={preventSubmit}>
        <Required label="Textarea" />
        <textarea aria-label="Note" required />
        <Button type="submit">Send text</Button>
      </form>
      <form onSubmit={preventSubmit}>
        <Required label="Custom" />
        <div
          ref={(slot) => {
            if (slot && !slot.firstChild) {
              slot.append(document.createElement('missing-control'));
            }
          }}
        />
        <Button type="submit">Send custom</Button>
      </form>
      <form onSubmit={preventSubmit}>
        <Required label="Named" />
        {/* Replaces the form's `elements` property with itself. */}
        <input aria-label="Elements" name="elements" required />
        <Button type="submit">Send named</Button>
      </form>
      <form onSubmit={preventSubmit}>
        <Required label="Kept" />
        <Button type="submit">Send kept</Button>
      </form>
      <form onSubmit={preventSubmit}>
        <Button type="reset">Reset other</Button>
      </form>
      <Required label="Formless" />
      <input aria-label="Code" required />
    </div>
  );
}

// A group in a shadow root or another window still hears its form, whose
// submit React's own handlers there never see, so the story stops it natively.
export const OtherRoots: Story = {
  play: async ({ canvasElement }) => {
    const host = canvasElement.querySelector('[data-testid="shadow-host"]');
    const frame = canvasElement.querySelector('iframe');
    await waitFor(async () => {
      await expect(host?.shadowRoot?.querySelector('form')).toBeTruthy();
      await expect(frame?.contentDocument?.querySelector('form')).toBeTruthy();
    });
    for (const root of [host?.shadowRoot, frame?.contentDocument]) {
      const form = root?.querySelector('form');
      const name = root?.querySelector<HTMLInputElement>('[aria-label="Name"]');
      if (!root || !form || !name) throw new Error('No form');
      form.addEventListener('submit', preventSubmit);
      // Blocked by the empty Name, so only the control's `invalid` counts.
      form.requestSubmit();
      await waitFor(async () => {
        await expect(isInvalidIn(root)).toBe(true);
      });
      form.reset();
      await waitFor(async () => {
        await expect(isInvalidIn(root)).toBe(false);
      });
      name.value = 'Ann';
      form.requestSubmit();
      await waitFor(async () => {
        await expect(isInvalidIn(root)).toBe(true);
      });
    }
  },
  render: () => (
    <div className="flex flex-col items-start gap-6">
      <ShadowHost />
      <FrameHost />
    </div>
  ),
};

function ElsewhereForm() {
  return (
    <form>
      <Required label="Elsewhere" />
      <input aria-label="Name" required />
    </form>
  );
}

function FrameHost() {
  const [body, setBody] = useState<HTMLElement | null>(null);
  return (
    <>
      <iframe
        ref={(frame) => {
          const frameBody = frame?.contentDocument?.body;
          if (frameBody && frameBody !== body) setBody(frameBody);
        }}
        sandbox="allow-forms allow-same-origin"
        title="Frame"
      />
      {body ? createPortal(<ElsewhereForm />, body) : null}
    </>
  );
}

function Required({ form, label }: { form?: string; label: string }) {
  return (
    <RadioGroup form={form} isRequired label={label} validationBehavior="aria">
      <RadioGroupItem value="free">Free</RadioGroupItem>
      <RadioGroupItem value="team">Team</RadioGroupItem>
    </RadioGroup>
  );
}

function ShadowHost() {
  const [root, setRoot] = useState<null | ShadowRoot>(null);
  return (
    <div
      data-testid="shadow-host"
      ref={(host) => {
        if (host && !host.shadowRoot) {
          setRoot(host.attachShadow({ mode: 'open' }));
        }
      }}
    >
      {root ? createPortal(<ElsewhereForm />, root) : null}
    </div>
  );
}
