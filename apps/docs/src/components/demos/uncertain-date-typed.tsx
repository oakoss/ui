import {
  PartialDateField,
  type PartialDateReading,
  type PartialDateValue,
} from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';
import {
  formatPartialDate,
  isLater,
  type PartialDate,
  toEDTF,
} from '@oakoss/ui/lib/partial-date';
import {
  type DateReading,
  readDate,
  type ReadDateOptions,
} from '@oakoss/ui/lib/read-date';
import { useState } from 'react';
import { useLocale } from 'react-aria-components';

type Kind = 'about' | 'after' | 'before' | 'between' | 'exact';

type Saved = { kind: Kind; latest: null | PartialDate } & PartialDateValue;

type Uncertain = {
  kind: Kind;
  // The later date of a `between`; the field holds the earlier one.
  latest: null | PartialDate;
  reading: PartialDateReading;
};

// Words for another language go here, and in `between`.
const words: { kind: Kind; label: string; pattern: RegExp }[] = [
  {
    kind: 'about',
    label: 'About',
    pattern: /^(?:(?:about|around|circa|abt|ca)\b\.?|c(?:\.|(?=\s*\d)))\s*/iu,
  },
  { kind: 'before', label: 'Before', pattern: /^(?:before|bef)\b\.?\s*/iu },
  { kind: 'after', label: 'After', pattern: /^(?:after|aft)\b\.?\s*/iu },
];
const between = /^bet(?:ween|\.)?\s+(?<first>.+?)\s+and\s+(?<last>.+)$/iu;

// Reads a date and the word in front of it, for the field or an import.
export function readUncertain(
  text: string,
  options: ReadDateOptions,
): Uncertain {
  const { first, last } = between.exec(text.trim())?.groups ?? {};
  if (first !== undefined && last !== undefined) {
    return readBetween(
      readDate(first, options),
      readDate(last, options),
      options,
    );
  }
  const word = words.find(({ pattern }) => pattern.test(text.trim()));
  if (!word) {
    return { kind: 'exact', latest: null, reading: readDate(text, options) };
  }
  const reading = readDate(text.trim().replace(word.pattern, ''), options);
  const label = (date: string) => `${word.label} ${date}`;
  return { kind: word.kind, latest: null, reading: { ...reading, label } };
}

export function UncertainDateTyped() {
  const { locale } = useLocale();
  const [saved, setSaved] = useState<Saved>({
    date: null,
    kind: 'exact',
    latest: null,
    text: '',
  });
  const change = ({ date, text }: PartialDateValue) => {
    const { kind, latest } = readUncertain(text, { locale });
    setSaved({ date, kind, latest, text });
  };
  const isBackwards =
    saved.date && saved.latest ? isLater(saved.date, saved.latest) : false;
  return (
    <div className="not-prose flex w-full max-w-sm flex-col gap-4">
      <PartialDateField
        allowsUnreadText
        description="For example, 1902, about 1902, or between 1880 and 1885"
        label="Date of birth"
        onChange={change}
        read={(text, options) => readUncertain(text, options).reading}
        value={saved}
        {...(isBackwards && {
          errorMessage: 'Put the earlier date first.',
          isInvalid: true,
        })}
      />
      <pre className="overflow-x-auto rounded-lg border p-3 text-xs">
        {JSON.stringify(saved, null, 2)}
      </pre>
    </div>
  );
}

function readBetween(
  first: DateReading,
  last: DateReading,
  options: ReadDateOptions,
): Uncertain {
  const latest = last.status === 'read' ? last.date : null;
  const starts =
    'dates' in first ? first.dates : 'date' in first ? [first.date] : [];
  // In `5 January and 10 February 1880` the year may be both dates', but from
  // December to January it isn't, so the text is kept.
  const isYearMissing = [latest, ...starts].some(
    (date) => date?.year === undefined,
  );
  if (latest === null || isYearMissing) {
    return { kind: 'between', latest: null, reading: { status: 'unreadable' } };
  }
  // The text is read again after a pick in the calendar, and not every
  // language's own dates can be.
  const written = formatPartialDate(latest, options);
  const isReadable = readDate(written, options).status === 'read';
  const label = (date: string) =>
    `Between ${date} and ${isReadable ? written : toEDTF(latest)}`;
  return { kind: 'between', latest, reading: { ...first, label } };
}
