import { FieldLegend, FieldSet } from '@oakoss/ui/components/ui/inputs/field';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { formatPartialDate } from '@oakoss/ui/lib/partial-date';
import { useState } from 'react';

const locale = 'en-US';

export function DateTrialBoxes() {
  const [month, setMonth] = useState<null | number>(null);
  const [day, setDay] = useState('');
  const [year, setYear] = useState('');
  const known = [
    year === '' ? undefined : `year ${year}`,
    month === null ? undefined : `month ${String(month)}`,
    day === '' ? undefined : `day ${day}`,
  ].filter((part) => part !== undefined);
  return (
    <div className="not-prose w-full max-w-sm">
      <FieldSet>
        <FieldLegend>Date of birth</FieldLegend>
        <div className="flex gap-2">
          <MonthSelect month={month} onChange={setMonth} />
          <TextField
            className="w-16"
            inputMode="numeric"
            label="Day"
            onChange={setDay}
            value={day}
          />
          <TextField
            className="w-20"
            inputMode="numeric"
            label="Year"
            onChange={setYear}
            value={year}
          />
        </div>
      </FieldSet>
      <DateTrialSaved
        date={known.length === 0 ? 'nothing' : known.join(', ')}
      />
    </div>
  );
}

export function DateTrialSaved({
  date,
  text,
}: {
  date: string;
  text?: string;
}) {
  return (
    <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">
      The app gets: {text === undefined ? '' : `“${text}” and `}
      <span className="font-mono">{date}</span>
    </p>
  );
}

function MonthSelect({
  month,
  onChange,
}: {
  month: null | number;
  onChange: (month: null | number) => void;
}) {
  return (
    <Select
      className="min-w-0 flex-1"
      label="Month"
      onChange={(key) =>
        onChange(key === null || key === 0 ? null : Number(key))
      }
      placeholder="Not known"
      value={month}
    >
      <SelectItem id={0}>Not known</SelectItem>
      {Array.from({ length: 12 }, (_, index) => (
        <SelectItem id={index + 1} key={index}>
          {formatPartialDate({ day: 1, month: index + 1 }, { locale }).replace(
            ' 1',
            '',
          )}
        </SelectItem>
      ))}
    </Select>
  );
}
