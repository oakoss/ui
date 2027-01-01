---
'@oakoss/ui': minor
---

Sidebar's files moved into their own folder, and six are now three. The menu and group parts come from `navigation/sidebar/sidebar-menu`, and the other parts, `SidebarProvider` and `useSidebar` included, from `navigation/sidebar/sidebar`. To update, add `sidebar` again with `--overwrite`, change every import, and delete the old `sidebar.tsx`, `sidebar-provider.tsx`, `sidebar-trigger.tsx`, `sidebar-layout.tsx`, `sidebar-group.tsx` and `sidebar-menu.tsx` from your `navigation` folder. Change them all together: an old part that uses the sidebar's state fails beside new ones with "useSidebar needs a SidebarProvider.", but an old collapsible `SidebarGroup` gives no error and, when closed, hides its items in icon mode. Helpers the parts share, such as `sidebarStrings`, `mobileQuery` and `useSidebarLayout`, are now internal. The move doesn't change how Sidebar looks or works.
