import type { Key } from 'react-aria-components';

import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { useState } from 'react';

export function ComboboxAdd() {
  const [labels, setLabels] = useState(['Census', 'Letter', 'Photo']);
  const [chosen, setChosen] = useState<Key | null>(null);
  const [text, setText] = useState('');
  const name = text.trim();
  const isNew =
    name !== '' &&
    labels.every((label) => label.toLowerCase() !== name.toLowerCase());
  return (
    <div className="not-prose flex max-w-sm flex-col gap-4">
      <Combobox
        inputValue={text}
        label="Label"
        onChange={(label) => {
          setChosen(label);
          setText(label === null ? '' : String(label));
        }}
        onInputChange={(input) => {
          setText(input);
          if (input === '') setChosen(null);
        }}
        value={chosen}
      >
        {labels.map((label) => (
          <ComboboxItem id={label} key={label}>
            {label}
          </ComboboxItem>
        ))}
        {isNew ? (
          <ComboboxItem
            // No label starts with a space, so none shares this id.
            id=" add"
            onAction={() => {
              setLabels([...labels, name]);
              setChosen(name);
              setText(name);
            }}
            textValue={text}
          >
            Add “{name}”
          </ComboboxItem>
        ) : null}
      </Combobox>
    </div>
  );
}
