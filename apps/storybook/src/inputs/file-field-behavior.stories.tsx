import type { Meta, StoryObj } from '@storybook/react-vite';

import { StringsProvider } from '@oakoss/ui/components/strings-provider';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  FileField,
  type FileFieldProps,
  FileItem,
  type RefusedFile,
} from '@oakoss/ui/components/ui/inputs/file-field/file-field';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import { useState } from 'react';
import { DropZone, Text, useDrag } from 'react-aria-components';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

import { announced, clearAnnouncer, wait } from '#/helpers/announcer';
import { part } from '#/helpers/parts';
import { clickReal } from '#/helpers/pointer';

import { names, shows } from '../foundations/strings-names';
import {
  broken,
  dropFiles,
  photo,
  pickFiles,
  transferOf,
  tree,
} from './file-field-demo';

const meta = {
  args: {
    className: 'max-w-md',
    label: 'Photos',
    name: 'photos',
    onChange: fn<(files: File[]) => void>(),
  },
  beforeEach: () => clearAnnouncer,
  component: FileField,
  title: 'Inputs/File Field/Behavior',
} satisfies Meta<typeof FileField>;

export default meta;

type Canvas = Parameters<NonNullable<Story['play']>>[0]['canvas'];

type Story = StoryObj<typeof meta>;

function Draggable() {
  const { dragProps } = useDrag({ getItems: () => [{ 'text/plain': 'Bell' }] });
  return (
    <div {...dragProps} role="button" tabIndex={0}>
      Drag me
    </div>
  );
}

function rows(canvas: Canvas) {
  return canvas
    .queryAllByRole('listitem')
    .map((row) => row.querySelector('.font-medium')?.textContent);
}

// The names of the files the story's form would send.
function sent() {
  const form = document.querySelector('form');
  if (!form) throw new Error('No form');
  return new FormData(form)
    .getAll('photos')
    .map((value) => (value instanceof File ? value.name : value));
}

function sentSizes() {
  const form = document.querySelector('form');
  if (!form) throw new Error('No form');
  return new FormData(form)
    .getAll('photos')
    .map((value) => (value instanceof File ? value.size : value));
}

const inForm: Story['render'] = (args) => (
  <Form
    onSubmit={(event) => event.preventDefault()}
    validationBehavior={args.validationBehavior ?? 'aria'}
  >
    <FileField {...args} />
    <Button type="submit">Save</Button>
    <Button type="reset" variant="outline">
      Reset
    </Button>
  </Form>
);

export const One: Story = {
  play: async ({ args, canvas }) => {
    pickFiles(tree);
    await waitFor(() => expect(rows(canvas)).toEqual(['bell-family.ged']));
    pickFiles(photo);
    await waitFor(() => expect(rows(canvas)).toEqual(['thomas-bell.png']));
    await expect(args.onChange).toHaveBeenLastCalledWith([photo]);
    await expect(sent()).toEqual(['thomas-bell.png']);
  },
  render: inForm,
};

// Files from the picker, a drop and a paste add up, in the list and the form.
export const Several: Story = {
  args: { allowsMultiple: true },
  play: async ({ canvas }) => {
    pickFiles(tree);
    await waitFor(() => expect(rows(canvas)).toHaveLength(1));
    dropFiles([photo]);
    await waitFor(() => expect(rows(canvas)).toHaveLength(2));
    canvas.getByRole('button', { name: 'Photos Choose files' }).focus();
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    // Firefox drops files from a ClipboardEvent a script makes.
    Object.defineProperty(paste, 'clipboardData', {
      value: transferOf([broken]),
    });
    document.activeElement?.dispatchEvent(paste);
    const names = ['bell-family.ged', 'thomas-bell.png', 'courthouse.heic'];
    await waitFor(() => expect(rows(canvas)).toEqual(names));
    await expect(sent()).toEqual(names);
    // An empty choice, as when the picker is canceled, changes nothing.
    pickFiles();
    await expect(rows(canvas)).toEqual(names);
    await waitFor(() =>
      expect(announced()).toEqual([
        '1 file added',
        '1 file added',
        '1 file added',
      ]),
    );
  },
  render: inForm,
};

export const Refused: Story = {
  args: {
    acceptedFileTypes: ['image/*'],
    allowsMultiple: true,
    maxFiles: 2,
    maxFileSize: 1000,
    onRefuse: fn<(refused: RefusedFile[]) => void>(),
  },
  play: async ({ args, canvas }) => {
    const big = new File([new Uint8Array(2000)], 'big.png', {
      type: 'image/png',
    });
    const copies = ['a.png', 'b.png'].map(
      (name) => new File([photo], name, { type: 'image/png' }),
    );
    pickFiles(tree, big, photo, ...copies);
    const reasons = [
      'bell-family.ged isn’t an accepted type of file.',
      'big.png is larger than 1 kB.',
      'You can choose up to 2 files.',
    ];
    await waitFor(() =>
      expect(
        Array.from(
          part('file-field-refusals').children,
          (item) => item.textContent,
        ),
      ).toEqual(reasons),
    );
    await expect(args.onRefuse).toHaveBeenCalledExactlyOnceWith([
      { name: 'bell-family.ged', reason: 'type' },
      { name: 'big.png', reason: 'size' },
      { name: 'b.png', reason: 'count' },
    ]);
    await waitFor(() =>
      expect(announced()).toEqual(['2 files added', reasons.join(' ')]),
    );
    // Gone at the next change.
    await userEvent.click(canvas.getByRole('button', { name: 'Remove a.png' }));
    await waitFor(() =>
      expect(canvas.queryByText(/larger than/u)).not.toBeInTheDocument(),
    );
  },
};

// Focus goes to the next file's button, then the one before, then the field's.
export const Removing: Story = {
  args: { allowsMultiple: true, defaultValue: [photo, broken, tree] },
  play: async ({ canvas }) => {
    const remove = (name: string) =>
      canvas.getByRole('button', { name: `Remove ${name}` });
    remove('courthouse.heic').focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(rows(canvas)).toHaveLength(2));
    await expect(remove('bell-family.ged')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(rows(canvas)).toHaveLength(1));
    await expect(remove('thomas-bell.png')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(rows(canvas)).toHaveLength(0));
    await expect(
      canvas.getByRole('button', { name: 'Photos Choose files' }),
    ).toHaveFocus();
    await expect(sent()).toEqual(['']);
    await waitFor(() =>
      expect(announced()).toEqual([
        'courthouse.heic removed',
        'bell-family.ged removed',
        'thomas-bell.png removed',
      ]),
    );
    // A removed file can be chosen again.
    pickFiles(photo);
    await waitFor(() => expect(rows(canvas)).toEqual(['thomas-bell.png']));
  },
  render: inForm,
};

export const LabelFocusesButton: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText('Photos'));
    await expect(
      canvas.getByRole('button', { name: 'Photos Choose file' }),
    ).toHaveFocus();
  },
};

const missing: Story['play'] = async ({ canvas }) => {
  const button = canvas.getByRole('button', { name: 'Photos Choose file' });
  await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(canvas.getByText('Choose a file.')).toBeVisible());
  await waitFor(() => expect(button).toHaveFocus());
  await expect(button).toHaveAccessibleDescription(/Choose a file\./u);
  pickFiles(photo);
  await waitFor(() =>
    expect(canvas.queryByText('Choose a file.')).not.toBeInTheDocument(),
  );
};

export const RequiredByForm: Story = {
  args: { isRequired: true },
  play: missing,
  render: inForm,
};

export const RequiredByBrowser: Story = {
  args: { isRequired: true, validationBehavior: 'native' },
  play: missing,
  render: inForm,
};

// A real click, since the browser empties file inputs after the reset event,
// once React has already rendered.
export const ResetWithForm: Story = {
  args: { allowsMultiple: true, defaultValue: [tree] },
  play: async ({ canvas }) => {
    pickFiles(photo);
    await waitFor(() => expect(rows(canvas)).toHaveLength(2));
    await clickReal(canvas.getByRole('button', { name: 'Reset' }));
    await waitFor(() => expect(rows(canvas)).toEqual(['bell-family.ged']));
    await expect(sent()).toEqual(['bell-family.ged']);
  },
  // A form that stops the event is emptied all the same.
  render: (args) => (
    <Form onReset={(event) => event.stopPropagation()}>
      <FileField {...args} />
      <Button type="reset">Reset</Button>
    </Form>
  ),
};

// A corrected scan often keeps its name, so names can't tell files apart.
export const SameName: Story = {
  args: { defaultValue: [photo] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Too blurry.')).toBeVisible();
    pickFiles(new File(['fixed'], photo.name, { type: photo.type }));
    await waitFor(() =>
      expect(canvas.queryByText('Too blurry.')).not.toBeInTheDocument(),
    );
    await expect(sentSizes()).toEqual([5]);
    await clickReal(canvas.getByRole('button', { name: 'Reset' }));
    await waitFor(() => expect(sentSizes()).toEqual([photo.size]));
  },
  render: (args) => (
    <Form
      validationBehavior="native"
      validationErrors={{ photos: 'Too blurry.' }}
    >
      <FileField {...args} />
      <Button type="reset">Reset</Button>
    </Form>
  ),
};

function Refusing(props: FileFieldProps) {
  const [errors, setErrors] = useState({});
  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault();
        setErrors({ photos: 'Too blurry.' });
      }}
      validationBehavior="aria"
      validationErrors={errors}
    >
      <FileField {...props} />
      <Button type="submit">Save</Button>
    </Form>
  );
}

// Two choices in a row still leave room for the server's answer.
export const ServerErrorAfterTwoPicks: Story = {
  play: async ({ canvas }) => {
    pickFiles(tree);
    await waitFor(() => expect(rows(canvas)).toEqual(['bell-family.ged']));
    pickFiles(photo);
    await waitFor(() => expect(rows(canvas)).toEqual(['thomas-bell.png']));
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(canvas.getByText('Too blurry.')).toBeVisible());
  },
  render: (args) => <Refusing {...args} />,
};

// A reset clears what was refused, and asks for nothing yet.
export const ResetWhenRequired: Story = {
  args: {
    acceptedFileTypes: ['image/*'],
    isRequired: true,
    validationBehavior: 'native',
  },
  play: async ({ canvas }) => {
    const reset = canvas.getByRole('button', { name: 'Reset' });
    pickFiles(tree);
    await waitFor(() =>
      expect(canvas.getByText(/isn’t an accepted/u)).toBeVisible(),
    );
    await clickReal(reset);
    await waitFor(() =>
      expect(canvas.queryByText(/isn’t an accepted/u)).not.toBeInTheDocument(),
    );
    pickFiles(photo);
    await waitFor(() => expect(rows(canvas)).toHaveLength(1));
    await clickReal(reset);
    await waitFor(() => expect(rows(canvas)).toHaveLength(0));
    await wait(100);
    await expect(canvas.queryByText('Choose a file.')).not.toBeInTheDocument();
  },
  render: inForm,
};

// An app that keeps its value has turned the file down, so it doesn't come
// back with the next one, and a reset leaves the form with the app's files.
export const TurnedDown: Story = {
  args: { allowsMultiple: true, value: [tree] },
  play: async ({ args, canvas }) => {
    pickFiles(broken);
    await waitFor(() => expect(args.onChange).toHaveBeenCalledTimes(1));
    pickFiles(photo);
    await waitFor(() =>
      expect(args.onChange).toHaveBeenLastCalledWith([tree, photo]),
    );
    await clickReal(canvas.getByRole('button', { name: 'Reset' }));
    await wait(100);
    await expect(sent()).toEqual(['bell-family.ged']);
  },
  render: inForm,
};

// A keyboard drag visits each target it could drop on, and carries no files.
export const KeyboardDrag: Story = {
  // A drag left going swallows the next story's clicks. It takes keys from
  // the frame after it starts.
  beforeEach: () => async () => {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve);
    });
    await userEvent.keyboard('{Escape}');
  },
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: 'Drag me' }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: /^DropZone/u })).toHaveFocus(),
    );
    await expect(part('file-field-drop-zone')).not.toHaveAttribute(
      'data-drop-target',
    );
  },
  render: (args) => (
    <>
      <Draggable />
      <FileField {...args} />
      <DropZone>
        <Text slot="label">Trash</Text>
      </DropZone>
    </>
  ),
};

// An app's own input in a row isn't the field's.
export const CaptionInRow: Story = {
  args: {
    defaultValue: [photo],
    renderItem: (item) => (
      <FileItem {...item}>
        <Input aria-label="Caption" />
      </FileItem>
    ),
  },
  play: async ({ canvas }) => {
    const caption = canvas.getByRole('textbox', { name: 'Caption' });
    await expect(caption).toHaveValue('');
    await userEvent.type(caption, 'Bell');
    await expect(caption).toHaveValue('Bell');
    await expect(rows(canvas)).toEqual(['thomas-bell.png']);
  },
};

// Every string of the field's own reaches its part.
export const OwnWords: Story = {
  play: async ({ canvas }) => {
    await shows([
      'fileField.chooseLabel',
      'fileField.requiredHint',
      'fileField.dropLabel',
      'fileField.chooseMultipleLabel',
      'fileField.dropMultipleLabel',
    ]);
    const big = new File([new Uint8Array(200)], 'big.png', {
      type: 'image/png',
    });
    pickFiles(tree, big, photo, photo);
    await userEvent.click(
      await canvas.findByRole('button', {
        name: 'fileField.removeLabel thomas-bell.png',
      }),
    );
    await waitFor(() =>
      expect(announced()).toEqual([
        'fileField.addedLabel 1',
        [
          'fileField.wrongTypeLabel bell-family.ged',
          'fileField.tooLargeLabel big.png 100 bytes',
          'fileField.tooManyLabel 1',
        ].join(' '),
        'fileField.removedLabel thomas-bell.png',
      ]),
    );
  },
  render: () => (
    <StringsProvider strings={names}>
      <FileField
        acceptedFileTypes={['image/*']}
        isRequired
        label="One"
        maxFileSize={100}
      />
      <FileField allowsMultiple label="Several" />
    </StringsProvider>
  ),
};
