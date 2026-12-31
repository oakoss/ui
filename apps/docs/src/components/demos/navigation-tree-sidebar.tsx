import {
  NavigationTree,
  NavigationTreeItem,
} from '@oakoss/ui/components/ui/navigation/navigation-tree/navigation-tree';
import {
  Sidebar,
  SidebarInset,
} from '@oakoss/ui/components/ui/navigation/sidebar';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
} from '@oakoss/ui/components/ui/navigation/sidebar-group';
import { SidebarContent } from '@oakoss/ui/components/ui/navigation/sidebar-layout';
import {
  SidebarProvider,
  useSidebar,
} from '@oakoss/ui/components/ui/navigation/sidebar-provider';
import { SidebarTrigger } from '@oakoss/ui/components/ui/navigation/sidebar-trigger';
import { useState } from 'react';
import { RouterProvider } from 'react-aria-components';

export function NavigationTreeSidebar() {
  // Outside the sidebar, whose sheet unmounts as it closes on a phone.
  const [route, setRoute] = useState('#nashville');
  return (
    <SidebarProvider keyboardShortcut={false} persistKey={false}>
      <Sidebar aria-label="Records">
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Archives</SidebarGroupLabel>
            <SidebarGroupContent>
              <Archives onRouteChange={setRoute} route={route} />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
      <SidebarInset elementType="div">
        <header className="flex items-center gap-2 border-b p-2">
          <SidebarTrigger />
        </header>
      </SidebarInset>
    </SidebarProvider>
  );
}

function Archives({
  onRouteChange,
  route,
}: {
  onRouteChange: (route: string) => void;
  route: string;
}) {
  const { setOpenMobile } = useSidebar();
  return (
    <RouterProvider
      navigate={(path) => {
        onRouteChange(path);
        // On a phone the sidebar is a sheet over the page.
        setOpenMobile(false);
      }}
    >
      <NavigationTree
        aria-label="Archives"
        defaultExpandedKeys={['tennessee']}
        selectedRoute={route}
      >
        <NavigationTreeItem id="tennessee" label="Tennessee">
          <NavigationTreeItem
            href="#nashville"
            id="nashville"
            label="Nashville"
          />
          <NavigationTreeItem href="#memphis" id="memphis" label="Memphis" />
        </NavigationTreeItem>
        <NavigationTreeItem id="kentucky" label="Kentucky">
          <NavigationTreeItem
            href="#louisville"
            id="louisville"
            label="Louisville"
          />
        </NavigationTreeItem>
      </NavigationTree>
    </RouterProvider>
  );
}
