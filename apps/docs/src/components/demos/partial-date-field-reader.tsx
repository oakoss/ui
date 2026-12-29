import {
  PartialDateField,
  type PartialDateReading,
} from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';
import { readDate, type ReadDateOptions } from '@oakoss/ui/lib/read-date';

const about = /^(?:about|abt\.?|c\.)\s+/iu;

export function PartialDateFieldReader() {
  return (
    <PartialDateField
      className="not-prose w-full max-w-sm"
      defaultValue={{ date: { year: 1902 }, text: 'abt 1902' }}
      label="Date of birth"
      read={readAbout}
    />
  );
}

function readAbout(text: string, options: ReadDateOptions): PartialDateReading {
  const reading = readDate(text.replace(about, ''), options);
  return about.test(text)
    ? { ...reading, label: (date) => `About ${date}` }
    : reading;
}
