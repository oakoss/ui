import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { useRef } from 'react';
import { useAsyncList } from 'react-aria-components';

type Person = { id: string; name: string };

const people: Person[] = [
  { id: 'ada', name: 'Ada Lovelace' },
  { id: 'grace', name: 'Grace Hopper' },
  { id: 'katherine', name: 'Katherine Johnson' },
];

export function ComboboxRetry() {
  const isOfflineRef = useRef(true);
  const list = useAsyncList<Person>({
    // Stands in for a server that's down until the first retry.
    load: ({ filterText = '' }) => {
      if (isOfflineRef.current) {
        return Promise.reject(new Error('Offline'));
      }
      const text = filterText.toLowerCase();
      return Promise.resolve({
        items: people.filter(({ name }) => name.toLowerCase().includes(text)),
      });
    },
  });
  return (
    <div className="not-prose flex max-w-sm flex-col gap-4">
      <Combobox
        inputValue={list.filterText}
        items={list.items}
        label="Person"
        loadingState={list.loadingState}
        onInputChange={(text) => {
          list.setFilterText(text);
        }}
        onRetry={() => {
          isOfflineRef.current = false;
          list.reload();
        }}
      >
        {(person) => <ComboboxItem>{person.name}</ComboboxItem>}
      </Combobox>
    </div>
  );
}
