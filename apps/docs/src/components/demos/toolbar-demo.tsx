import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Toggle } from '@oakoss/ui/components/ui/inputs/toggle';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@oakoss/ui/components/ui/inputs/toggle-group';
import {
  Toolbar,
  ToolbarSeparator,
} from '@oakoss/ui/components/ui/inputs/toolbar';

export function ToolbarDemo() {
  return (
    <Toolbar aria-label="Family tree" className="not-prose">
      <ToggleGroup
        aria-label="View"
        defaultSelectedKeys={['tree']}
        disallowEmptySelection
      >
        <ToggleGroupItem id="tree">Tree</ToggleGroupItem>
        <ToggleGroupItem id="list">List</ToggleGroupItem>
      </ToggleGroup>
      <ToolbarSeparator />
      <Toggle>Photos</Toggle>
      <ToolbarSeparator />
      <Button>Print</Button>
    </Toolbar>
  );
}
