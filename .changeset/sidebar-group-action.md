---
'@oakoss/ui': patch
---

In a Sidebar group that opens and has a `SidebarGroupAction`, the chevron and the action sit side by side. They were drawn on top of each other. The action is now 24px wide instead of 20, so a pointer hits it more easily beside the label, with its icon where it was. If you moved the action or padded the label to keep them apart, remove those classes.
