import { ActionGroup } from '@oakoss/ui/components/ui/inputs/action-group';
import { Button } from '@oakoss/ui/components/ui/inputs/button';

export function ActionGroupDemo() {
  return (
    <ActionGroup>
      <Button>Save changes</Button>
      <Button variant="outline">Preview</Button>
      <Button variant="ghost">Cancel</Button>
    </ActionGroup>
  );
}
