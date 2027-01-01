import {
  Combobox,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  ComboboxRoot,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import { useState } from 'react';
import { expect, screen, userEvent, waitFor } from 'storybook/test';

import { keyReal } from '#/helpers/keyboard';

import preview from '../../.storybook/preview';
import {
  Between,
  combobox,
  flip,
  holdsFocus,
  leavesPlace,
  onChange,
  onOpenChange,
  onSubmit,
  opened,
  popup,
  savesInPlace,
} from './disabled-in-use-demo';

const meta = preview.meta({
  beforeEach: () => {
    onChange.mockClear();
    onOpenChange.mockClear();
    onSubmit.mockClear();
  },
  title: 'Inputs/Disabled In Use/Combobox',
});

// What was typed goes back to the chosen option's text, and no more goes in.
export const Open = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    await opened(input, 'B');
    onOpenChange.mockClear();
    flip();
    await waitFor(() => expect(popup()).toBeNull());
    await holdsFocus(input);
    await keyReal('x{Enter}');
    await expect(input).toHaveValue('Ash');
    await expect(onChange).not.toHaveBeenCalled();
    await expect(onSubmit).not.toHaveBeenCalled();
    // Closed once, not opened again by the text put back.
    await expect(onOpenChange).toHaveBeenCalledTimes(1);
    await leavesPlace(input);
    await expect(input).toHaveValue('Ash');
  },
  render: () => <Between control={combobox} />,
});

export const Saves = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    await opened(input, '{ArrowDown}');
    await keyReal('{ArrowDown}{Enter}');
    await savesInPlace(input);
  },
  render: () => <Between control={combobox} savesAfter={0} />,
});

// An app that controls both the value and the text hears nothing but the text
// put back, whether it applies it or not.
export const Controlled = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    await opened(input, '{ArrowDown}');
    flip();
    await waitFor(() => expect(popup()).toBeNull());
    await holdsFocus(input);
    await expect(onChange).not.toHaveBeenCalled();
    await leavesPlace(input);
    await expect(onChange).not.toHaveBeenCalled();
  },
  render: () => (
    <Between
      control={(props) => (
        <Combobox
          {...props}
          defaultItems={[{ id: 'ash' }, { id: 'birch' }]}
          inputValue="B"
          label="Tree"
          onInputChange={() => undefined}
          value="ash"
        >
          {({ id }) => <ComboboxItem id={id}>{id}</ComboboxItem>}
        </Combobox>
      )}
    />
  ),
});

// Read-only, a Combobox takes no pick and keeps focus in its input.
export const ReadOnly = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    await opened(input, 'B');
    flip();
    await waitFor(() => expect(popup()).toBeNull());
    await expect(input).toHaveFocus();
    await expect(input).toHaveValue('Ash');
    await expect(onChange).not.toHaveBeenCalled();
  },
  render: () => (
    <Between
      control={({ isDisabled, ...props }) => (
        <Combobox
          {...props}
          defaultValue="ash"
          isReadOnly={isDisabled}
          label="Tree"
        >
          <ComboboxItem id="ash">Ash</ComboboxItem>
          <ComboboxItem id="birch">Birch</ComboboxItem>
        </Combobox>
      )}
    />
  ),
});

// Picked with the mouse, focus never leaves the input.
export const SavesByMouse = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    await opened(input, '{ArrowDown}');
    await userEvent.click(screen.getByRole('option', { name: 'Birch' }));
    await savesInPlace(input);
    await expect(input).toHaveValue('Birch');
  },
  render: () => <Between control={combobox} savesAfter={0} />,
});

// A chosen option that isn't loaded keeps its value and its text, typed over or
// not: React Aria clears the value of an emptied input.
export const ChoiceNotLoaded = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    flip();
    await waitFor(() => expect(input).toBeDisabled());
    await expect(input).toHaveValue('Ash');
    flip();
    await waitFor(() => expect(input).toBeEnabled());
    input.focus();
    await keyReal('x');
    await expect(input).toHaveValue('Ashx');
    flip();
    await holdsFocus(input);
    await expect(input).toHaveValue('Ash');
    await leavesPlace(input);
    await expect(onChange).not.toHaveBeenCalled();
  },
  render: () => (
    <Between
      control={(props) => (
        <Combobox
          {...props}
          defaultInputValue="Ash"
          defaultValue="ash"
          items={[{ id: 'birch', name: 'Birch' }]}
          label="Tree"
        >
          {({ id, name }) => <ComboboxItem id={id}>{name}</ComboboxItem>}
        </Combobox>
      )}
    />
  ),
});

// A new choice keeps its text once a search has taken its option away.
export const ChoiceSearchedAway = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    await opened(input, '{ArrowDown}');
    await keyReal('{ArrowDown}{Enter}');
    await expect(input).toHaveValue('Birch');
    onChange.mockClear();
    await keyReal('c');
    flip();
    await holdsFocus(input);
    await expect(input).toHaveValue('Birch');
    await expect(onChange).not.toHaveBeenCalled();
  },
  render: () => <Between control={(props) => <Searched {...props} />} />,
});

function Searched(props: Parameters<typeof combobox>[0]) {
  const [text, setText] = useState('Ash');
  const trees = text.endsWith('c') ? ['Cedar'] : ['Ash', 'Birch'];
  return (
    <Combobox
      {...props}
      defaultValue="Ash"
      inputValue={text}
      items={trees.map((id) => ({ id }))}
      label="Tree"
      onInputChange={setText}
    >
      {({ id }) => <ComboboxItem id={id}>{id}</ComboboxItem>}
    </Combobox>
  );
}

// A choice the app makes while someone types keeps its own text.
export const AppChooses = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    input.focus();
    await userEvent.click(screen.getByRole('button', { name: 'Use birch' }));
    input.focus();
    flip();
    await holdsFocus(input);
    await expect(input).toHaveValue('Birch');
  },
  render: () => <Between control={(props) => <Chosen {...props} />} />,
});

function Chosen(props: Parameters<typeof combobox>[0]) {
  const [tree, setTree] = useState({ id: 'ash', text: 'Ash' });
  return (
    <>
      <Combobox
        {...props}
        inputValue={tree.text}
        label="Tree"
        onInputChange={(text) => setTree({ ...tree, text })}
        value={tree.id}
      >
        <ComboboxItem id="ash">Ash</ComboboxItem>
      </Combobox>
      <button
        onClick={() => setTree({ id: 'birch', text: 'Birch' })}
        onPointerDown={(event) => event.preventDefault()}
        type="button"
      >
        Use birch
      </button>
    </>
  );
}

// With the choice cleared first, what's typed next goes back to nothing.
export const ClearedFirst = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    await userEvent.clear(input);
    await keyReal('x');
    flip();
    await holdsFocus(input);
    await expect(input).toHaveValue('');
  },
  render: () => (
    <Between
      control={(props) => (
        <Combobox {...props} defaultValue="ash" label="Tree">
          <ComboboxItem id="ash">Ash</ComboboxItem>
        </Combobox>
      )}
    />
  ),
});

// Text the app put there, with nothing chosen, comes back.
export const DraftText = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    input.focus();
    await keyReal('x');
    flip();
    await holdsFocus(input);
    await expect(input).toHaveValue('As');
  },
  render: () => (
    <Between
      control={(props) => (
        <Combobox {...props} defaultInputValue="As" label="Tree">
          <ComboboxItem id="ash">Ash</ComboboxItem>
        </Combobox>
      )}
    />
  ),
});

// Its input isn't a disabled one then, but its text still stays out of the form.
export const SendsNothing = meta.story({
  play: async () => {
    const input = screen.getByRole<HTMLInputElement>('combobox');
    const sent = () => input.form && new FormData(input.form).has('tree');
    input.focus();
    await keyReal('z');
    await expect(sent()).toBe(true);
    flip();
    await holdsFocus(input);
    await expect(sent()).toBe(false);
  },
  render: () => (
    <Between
      control={(props) => (
        <Combobox {...props} allowsCustomValue label="Tree" name="tree">
          <ComboboxItem id="ash">Ash</ComboboxItem>
        </Combobox>
      )}
    />
  ),
});

// Custom text is an answer, so it stays.
export const CustomText = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    input.focus();
    await keyReal('z');
    flip();
    await holdsFocus(input);
    await expect(input).toHaveValue('z');
  },
  render: () => (
    <Between
      control={(props) => (
        <Combobox {...props} allowsCustomValue label="Tree">
          <ComboboxItem id="ash">Ash</ComboboxItem>
        </Combobox>
      )}
    />
  ),
});

// Nor is the value cleared when the app gave no text for it.
export const ChoiceWithoutText = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    input.focus();
    await keyReal('x');
    flip();
    await holdsFocus(input);
    await leavesPlace(input);
    await expect(onChange).not.toHaveBeenCalled();
  },
  render: () => (
    <Between
      control={(props) => (
        <Combobox {...props} defaultValue="ash" label="Tree">
          <ComboboxItem id="birch">Birch</ComboboxItem>
        </Combobox>
      )}
    />
  ),
});

// Several choices aren't shown in the input, so none of them is put there.
export const Multiple = meta.story({
  play: async () => {
    const input = screen.getByRole('combobox');
    await opened(input, 'B');
    flip();
    await waitFor(() => expect(popup()).toBeNull());
    await expect(input).toHaveValue('');
    await expect(onChange).not.toHaveBeenCalled();
  },
  render: () => (
    <Between
      control={(props) => (
        <ComboboxRoot
          {...props}
          defaultValue={['ash']}
          selectionMode="multiple"
        >
          <FieldLabel>Trees</FieldLabel>
          <Input />
          <ComboboxContent>
            <ComboboxList>
              <ComboboxItem id="ash">Ash</ComboboxItem>
              <ComboboxItem id="birch">Birch</ComboboxItem>
            </ComboboxList>
          </ComboboxContent>
        </ComboboxRoot>
      )}
    />
  ),
});
