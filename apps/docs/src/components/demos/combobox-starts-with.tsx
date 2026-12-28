import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';
import { useFilter } from 'react-aria-components';

const airports = [
  { city: 'Amsterdam', code: 'AMS' },
  { city: 'Boston', code: 'BOS' },
  { city: 'Osaka', code: 'OSA' },
  { city: 'Oslo', code: 'OSL' },
];

export function ComboboxStartsWith() {
  const { startsWith } = useFilter({ sensitivity: 'base' });
  return (
    <div className="not-prose flex max-w-sm flex-col gap-4">
      <Combobox
        defaultFilter={(text, input) => startsWith(text, input.trim())}
        label="Airport code"
      >
        {airports.map(({ city, code }) => (
          <ComboboxItem description={city} id={code} key={code}>
            {code}
          </ComboboxItem>
        ))}
      </Combobox>
    </div>
  );
}
