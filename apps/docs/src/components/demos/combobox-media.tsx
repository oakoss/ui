import { Avatar, AvatarFallback } from '@oakoss/ui/components/ui/data/avatar';
import {
  Combobox,
  ComboboxItem,
} from '@oakoss/ui/components/ui/inputs/combobox';

const people = [
  { id: '1', initials: 'JS', lived: '1842–1910 · Boston', name: 'John Smith' },
  { id: '2', initials: 'JS', lived: '1871–1938 · Leeds', name: 'John Smith' },
  { id: '3', initials: 'MS', lived: '1849–1921 · Boston', name: 'Mary Smith' },
];

export function ComboboxMedia() {
  return (
    <div className="not-prose flex max-w-sm flex-col gap-4">
      <Combobox label="Person">
        {people.map(({ id, initials, lived, name }) => (
          <ComboboxItem
            description={lived}
            id={id}
            key={id}
            media={
              <Avatar size="sm">
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            }
          >
            {name}
          </ComboboxItem>
        ))}
      </Combobox>
    </div>
  );
}
