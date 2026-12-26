import * as Icon from '@oakoss/ui/components/icons';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Toolbar,
  ToolbarSeparator,
} from '@oakoss/ui/components/ui/inputs/toolbar';

export function ToolbarVertical() {
  return (
    <Toolbar
      aria-label="Page order"
      className="not-prose"
      orientation="vertical"
      size="sm"
      variant="floating"
    >
      <Button aria-label="Move up" size="icon">
        <Icon.ArrowUp aria-hidden />
      </Button>
      <Button aria-label="Move down" size="icon">
        <Icon.ArrowDown aria-hidden />
      </Button>
      <ToolbarSeparator />
      <Button aria-label="Add a page" size="icon">
        <Icon.Plus aria-hidden />
      </Button>
    </Toolbar>
  );
}
