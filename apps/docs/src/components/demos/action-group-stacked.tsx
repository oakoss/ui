import { ActionGroup } from '@oakoss/ui/components/ui/inputs/action-group';
import { Button } from '@oakoss/ui/components/ui/inputs/button';

export function ActionGroupStacked() {
  return (
    <div className="not-prose w-64 max-w-full">
      <ActionGroup>
        <Button lang="de">Änderungen speichern und später fortfahren</Button>
        <Button lang="de" variant="outline">
          Abbrechen
        </Button>
      </ActionGroup>
    </div>
  );
}
