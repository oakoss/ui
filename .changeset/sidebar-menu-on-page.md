---
'@oakoss/ui': minor
---

Sidebar's menu and group parts work without a sidebar or a `SidebarProvider`, as the list of pages beside an app's settings. Its links and buttons threw there before. On the page they take its colors rather than the sidebar's, which a theme can set apart; to recolor one there, set `--accent` above it, or `--sidebar-accent` on the group or menu itself. In a sidebar painted unlike the page, a menu button with `variant="outline"`, its badge and its action now take the page's text color, since its fill is the page's.
