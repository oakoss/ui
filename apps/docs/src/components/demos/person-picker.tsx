import { Avatar, AvatarFallback } from '@oakoss/ui/components/ui/data/avatar';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { Form } from '@oakoss/ui/components/ui/inputs/form';
import { Switch } from '@oakoss/ui/components/ui/inputs/switch';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import {
  Dialog,
  DialogClose,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@oakoss/ui/components/ui/overlays/dialog';
import { useRef, useState } from 'react';
import { useAsyncList } from 'react-aria-components';

type Person = { id: string; lived: string; name: string };

const people: Person[] = [
  { id: '1', lived: '1842–1910 · Boston', name: 'John Smith' },
  { id: '2', lived: '1871–1938 · Leeds', name: 'John Smith' },
  { id: '3', lived: '1849–1921 · Boston', name: 'Mary Smith' },
  { id: '4', lived: '1815–1852 · London', name: 'Ada Lovelace' },
];

type SavePerson = (name: string, lived: string) => Promise<void>;

type Years = { born: string; died: string };

export function PersonPicker() {
  const { choose, isOfflineRef, list, person } = usePeople();
  return (
    <div className="not-prose flex w-full max-w-sm flex-col items-start gap-4">
      <PersonField choose={choose} list={list} person={person} />
      <NewPerson
        onSave={async (name, lived) => {
          choose(await save(name, lived, isOfflineRef.current));
        }}
      />
      <Switch
        onChange={(isOffline) => {
          isOfflineRef.current = isOffline;
        }}
      >
        Go offline
      </Switch>
    </div>
  );
}

function formatYears({ born, died }: Years) {
  return died === '' ? `Born ${born}` : `${born}–${died}`;
}

function Initials({ name }: { name: string }) {
  const initials = name.split(' ').map((word) => word.slice(0, 1));
  return (
    <Avatar size="sm">
      <AvatarFallback>{initials.join('').slice(0, 2)}</AvatarFallback>
    </Avatar>
  );
}

function NewPerson({ onSave }: { onSave: SavePerson }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  return (
    <DialogTrigger
      isOpen={isOpen}
      onOpenChange={(open) => {
        // Closed, a save would still land, or fail with nobody told.
        if (!isSaving) setIsOpen(open);
      }}
    >
      <Button size="sm" variant="outline">
        Add someone new
      </Button>
      <Dialog>
        <DialogHeader>
          <DialogTitle>Add someone new</DialogTitle>
        </DialogHeader>
        <NewPersonForm
          isSaving={isSaving}
          onSave={async (name, lived) => {
            setIsSaving(true);
            try {
              await onSave(name, lived);
              setIsOpen(false);
            } finally {
              setIsSaving(false);
            }
          }}
        />
      </Dialog>
    </DialogTrigger>
  );
}

// Its state goes with the dialog, so it opens empty each time.
function NewPersonForm({
  isSaving,
  onSave,
}: {
  isSaving: boolean;
  onSave: SavePerson;
}) {
  const [name, setName] = useState('');
  const [place, setPlace] = useState('');
  const [years, setYears] = useState<Years>({ born: '', died: '' });
  const [hasFailed, setHasFailed] = useState(false);
  const submit = async () => {
    setHasFailed(false);
    try {
      await onSave(name.trim(), `${formatYears(years)} · ${place.trim()}`);
    } catch {
      setHasFailed(true);
    }
  };
  return (
    <Form
      isPending={isSaving}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <TextField
        isRequired
        label="Name"
        onChange={setName}
        validate={(text) => (text.trim() === '' ? 'Enter a name.' : null)}
        value={name}
      />
      <YearFields onChange={setYears} years={years} />
      <TextField
        isRequired
        label="Place"
        onChange={setPlace}
        validate={(text) => (text.trim() === '' ? 'Enter a place.' : null)}
        value={place}
      />
      {hasFailed ? <SaveError /> : null}
      <DialogFooter>
        <DialogClose isDisabled={isSaving}>Cancel</DialogClose>
        <Button type="submit">Add</Button>
      </DialogFooter>
    </Form>
  );
}

function PersonField({
  choose,
  list,
  person,
}: Pick<ReturnType<typeof usePeople>, 'choose' | 'list' | 'person'>) {
  return (
    <Combobox
      className="w-full"
      description={person?.lived ?? 'Search by name.'}
      emptyLabel="Nobody by that name"
      inputValue={list.filterText}
      items={list.items}
      label="Person"
      loadingState={list.loadingState}
      onChange={(id) => {
        // A search can leave the chosen person out of the list.
        choose(id === null ? null : (list.getItem(id) ?? person));
      }}
      onInputChange={(text) => {
        if (text === '') choose(null);
        else list.setFilterText(text);
      }}
      onRetry={() => {
        list.reload();
      }}
      value={person?.id ?? null}
    >
      {({ lived, name }) => (
        <ComboboxItem
          description={lived}
          media={<Initials name={name} />}
          textValue={name}
        >
          {name}
        </ComboboxItem>
      )}
    </Combobox>
  );
}

function respond() {
  return new Promise((resolve) => {
    setTimeout(resolve, 800);
  });
}

// These two stand in for a server.
async function save(name: string, lived: string, isOffline: boolean) {
  await respond();
  if (isOffline) throw new Error('Offline');
  const person = { id: String(people.length + 1), lived, name };
  people.push(person);
  return person;
}

function SaveError() {
  return (
    <p className="text-sm text-destructive-text" role="alert">
      Couldn’t save. Check your connection and try again.
    </p>
  );
}

async function search(text: string, isOffline: boolean, signal: AbortSignal) {
  await respond();
  signal.throwIfAborted();
  if (isOffline) throw new Error('Offline');
  const words = text.trim().toLowerCase().split(/\s+/u);
  return people.filter(({ name }) =>
    words.every((word) => name.toLowerCase().includes(word)),
  );
}

function usePeople() {
  const isOfflineRef = useRef(false);
  const [person, setPerson] = useState<null | Person>(null);
  const list = useAsyncList<Person>({
    load: async ({ filterText = '', signal }) => ({
      items: await search(filterText, isOfflineRef.current, signal),
    }),
  });
  const choose = (next: null | Person) => {
    setPerson(next);
    list.setFilterText(next?.name ?? '');
  };
  return { choose, isOfflineRef, list, person };
}

function validateYear(year: string) {
  const isPast =
    /^[1-9]\d{3}$/u.test(year) && Number(year) <= new Date().getFullYear();
  return isPast ? null : 'Enter a year, like 1902.';
}

function YearFields({
  onChange,
  years,
}: {
  onChange: (years: Years) => void;
  years: Years;
}) {
  return (
    <div className="grid grid-cols-2 items-start gap-4">
      <TextField
        inputMode="numeric"
        isRequired
        label="Born"
        onChange={(born) => {
          onChange({ ...years, born: born.trim() });
        }}
        validate={validateYear}
        value={years.born}
      />
      <TextField
        description="Empty if living."
        inputMode="numeric"
        label="Died"
        onChange={(died) => {
          onChange({ ...years, died: died.trim() });
        }}
        validate={(year) => {
          if (year === '') return null;
          return Number(year) < Number(years.born)
            ? 'Died can’t be before Born.'
            : validateYear(year);
        }}
        value={years.died}
      />
    </div>
  );
}
