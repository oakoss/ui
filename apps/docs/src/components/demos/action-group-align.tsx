import { ActionGroup } from '@oakoss/ui/components/ui/inputs/action-group';
import { Button } from '@oakoss/ui/components/ui/inputs/button';

export function ActionGroupAlign() {
  return (
    <div className="not-prose w-full space-y-6">
      <ActionGroup align="center">
        <Button>Add a source</Button>
        <Button variant="outline">Import</Button>
      </ActionGroup>
      <ActionGroup align="end" size="sm">
        <Button>Confirm</Button>
        <Button variant="outline">Not now</Button>
      </ActionGroup>
    </div>
  );
}
