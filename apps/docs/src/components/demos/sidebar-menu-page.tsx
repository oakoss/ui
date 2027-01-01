import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@oakoss/ui/components/ui/navigation/sidebar/sidebar-menu';
import { useState } from 'react';
import { RouterProvider } from 'react-aria-components';

const sections = [
  { label: 'Account', pages: ['Profile', 'Security', 'Notifications'] },
  { label: 'Archive', pages: ['Members', 'Storage'] },
];

// RouterProvider stands in for the app's router, so the links stay on this
// page.
export function SidebarMenuPage() {
  const [path, setPath] = useState('#Profile');
  return (
    <RouterProvider navigate={setPath}>
      <div className="not-prose flex w-full max-w-xl flex-col gap-6 sm:flex-row">
        <nav aria-label="Settings" className="shrink-0 sm:w-48">
          {sections.map(({ label, pages }) => (
            <SidebarGroup key={label}>
              <SidebarGroupLabel>{label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {pages.map((page) => (
                    <SidebarMenuItem key={page}>
                      <SidebarMenuButton
                        href={`#${page}`}
                        isCurrent={path === `#${page}`}
                      >
                        <span>{page}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
        <div className="flex-1 p-2">
          <h3 className="text-lg font-semibold">{path.slice(1)}</h3>
        </div>
      </div>
    </RouterProvider>
  );
}
