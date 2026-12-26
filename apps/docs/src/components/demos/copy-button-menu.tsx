import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { useCopy } from '@oakoss/ui/components/ui/inputs/copy-button';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';

export function CopyButtonMenu() {
  const { copy } = useCopy();
  return (
    <DropdownMenuTrigger>
      <Button variant="outline">Share</Button>
      <DropdownMenu>
        <DropdownMenuItem
          onAction={() => void copy('https://example.com/people/thomas-bell')}
        >
          Copy link
        </DropdownMenuItem>
        <DropdownMenuItem onAction={() => void copy('Thomas Bell')}>
          Copy name
        </DropdownMenuItem>
      </DropdownMenu>
    </DropdownMenuTrigger>
  );
}
