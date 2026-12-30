import { FieldLegend, FieldSet } from '@oakoss/ui/components/ui/inputs/field';
import {
  PartialDateField,
  type PartialDateValue,
} from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { isLater } from '@oakoss/ui/lib/partial-date';
import { useState } from 'react';

type Kind = {
  id: 'about' | 'after' | 'before' | 'between' | 'exact';
  name: string;
};

const exact: Kind = { id: 'exact', name: 'Exactly' };
const kinds: Kind[] = [
  exact,
  { id: 'about', name: 'About' },
  { id: 'before', name: 'Before' },
  { id: 'after', name: 'After' },
  { id: 'between', name: 'Between' },
];
const blank: PartialDateValue = { date: null, text: '' };

export function UncertainDateMenu() {
  const [kind, setKind] = useState(exact);
  const [value, setValue] = useState(blank);
  // Kept while another kind is chosen, so going back brings it back.
  const [last, setLast] = useState(blank);
  const isBetween = kind.id === 'between';
  return (
    <div className="not-prose flex w-full max-w-xl flex-col gap-4">
      <FieldSet className="gap-3">
        <FieldLegend variant="label">Date of birth</FieldLegend>
        <div className="flex flex-col gap-4 sm:flex-row">
          <Select
            className="sm:w-36"
            items={kinds}
            label="How sure"
            onChange={(key) =>
              setKind(kinds.find(({ id }) => id === key) ?? exact)
            }
            value={kind.id}
          >
            {({ id, name }) => <SelectItem id={id}>{name}</SelectItem>}
          </Select>
          <PartialDateField
            className="flex-1"
            isRequired={isBetween}
            label={isBetween ? 'Earliest date' : 'Date'}
            onChange={setValue}
            value={value}
          />
          {isBetween ? (
            <PartialDateField
              className="flex-1"
              isRequired
              label="Latest date"
              onChange={setLast}
              value={last}
              {...(isBackwards(value, last) && {
                errorMessage: 'Enter a date after the earliest one.',
                isInvalid: true,
              })}
            />
          ) : null}
        </div>
      </FieldSet>
      <pre className="overflow-x-auto rounded-lg border p-3 text-xs">
        {JSON.stringify(savedDate(kind, value, last), null, 2)}
      </pre>
    </div>
  );
}

function isBackwards(first: PartialDateValue, last: PartialDateValue) {
  return first.date && last.date ? isLater(first.date, last.date) : false;
}

// The same shape the typed version saves. The text waits for every date it needs.
function savedDate(
  { id: kind, name }: Kind,
  { date, text }: PartialDateValue,
  last: PartialDateValue,
) {
  const isBetween = kind === 'between';
  const words = isBetween
    ? `${name} ${text} and ${last.text}`
    : `${kind === 'exact' ? '' : name} ${text}`.trim();
  const isEmpty = text === '' || (isBetween && last.text === '');
  return {
    date,
    kind,
    latest: isBetween ? last.date : null,
    text: isEmpty ? '' : words,
  };
}
