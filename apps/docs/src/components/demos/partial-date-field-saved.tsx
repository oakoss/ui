import {
  PartialDateField,
  type PartialDateValue,
} from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';
import { useState } from 'react';

const saved: PartialDateValue = {
  date: { day: 3, month: 4, year: 1902 },
  text: '3/4/1902',
};

export function PartialDateFieldSaved() {
  const [birth, setBirth] = useState(saved);
  return (
    <div className="not-prose flex w-full max-w-sm flex-col gap-4">
      <PartialDateField
        label="Date of birth"
        onChange={setBirth}
        value={birth}
      />
      <pre className="overflow-x-auto rounded-lg border p-3 text-xs">
        {JSON.stringify(birth, null, 2)}
      </pre>
    </div>
  );
}
