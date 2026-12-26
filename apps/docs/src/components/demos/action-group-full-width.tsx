import { ActionGroup } from '@oakoss/ui/components/ui/inputs/action-group';
import { Button } from '@oakoss/ui/components/ui/inputs/button';

export function ActionGroupFullWidth() {
  return (
    <div className="not-prose w-80 max-w-full">
      <ActionGroup fullWidth>
        <Button>Inspect directory</Button>
        <Button variant="outline">Check later</Button>
        <Button variant="outline">Dismiss</Button>
      </ActionGroup>
    </div>
  );
}
