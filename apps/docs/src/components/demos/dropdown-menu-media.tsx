import { Avatar, AvatarFallback } from '@oakoss/ui/components/ui/data/avatar';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';

const trees = [
  { id: 'brandt', initials: 'B', name: 'Brandt', people: '214 people' },
  { id: 'smith', initials: 'S', name: 'Smith', people: '1,480 people' },
];

export function DropdownMenuMedia() {
  return (
    <div className="not-prose">
      <DropdownMenuTrigger>
        <Button variant="outline">Family tree</Button>
        <DropdownMenu
          defaultSelectedKeys={['brandt']}
          disallowEmptySelection
          selectionMode="single"
        >
          {trees.map(({ id, initials, name, people }) => (
            <DropdownMenuItem
              description={people}
              id={id}
              key={id}
              media={
                <Avatar size="sm">
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
              }
            >
              {name}
            </DropdownMenuItem>
          ))}
        </DropdownMenu>
      </DropdownMenuTrigger>
    </div>
  );
}
