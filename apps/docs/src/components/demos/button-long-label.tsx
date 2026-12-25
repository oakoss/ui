import { Button } from '@oakoss/ui/components/ui/inputs/button';

export function ButtonLongLabel() {
  return (
    <div className="not-prose flex w-64 max-w-full flex-wrap gap-3">
      <Button className="max-w-full whitespace-normal" lang="de">
        Änderungen speichern und später fortfahren
      </Button>
      <Button intent="neutral" lang="de" variant="outline">
        Abbrechen
      </Button>
    </div>
  );
}
