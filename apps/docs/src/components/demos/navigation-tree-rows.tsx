import * as Icon from '@oakoss/ui/components/icons';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  NavigationTree,
  NavigationTreeItem,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import { useState } from 'react';
import { RouterProvider } from 'react-aria-components';

export function NavigationTreeRows() {
  const [route, setRoute] = useState('#anna');
  return (
    <RouterProvider navigate={setRoute}>
      <NavigationTree
        aria-label="Papers"
        className="not-prose max-w-80"
        defaultExpandedKeys={['letters']}
        selectedRoute={route}
      >
        <NavigationTreeItem
          count={2}
          description="1902 to 1911"
          end={
            <DropdownMenuTrigger>
              <Button
                aria-label="Options for Letters"
                intent="neutral"
                size="icon-sm"
                variant="ghost"
              >
                <Icon.Ellipsis />
              </Button>
              <DropdownMenu>
                <DropdownMenuItem>Rename</DropdownMenuItem>
                <DropdownMenuItem>Share</DropdownMenuItem>
              </DropdownMenu>
            </DropdownMenuTrigger>
          }
          id="letters"
          label="Letters"
        >
          <NavigationTreeItem
            href="#anna"
            id="anna"
            label="Anna to her sister, on the crossing and the first winter"
            media={<Icon.File />}
          />
          <NavigationTreeItem
            href="#ruth"
            id="ruth"
            label="Ruth to Anna"
            media={<Icon.File />}
          />
        </NavigationTreeItem>
      </NavigationTree>
    </RouterProvider>
  );
}
