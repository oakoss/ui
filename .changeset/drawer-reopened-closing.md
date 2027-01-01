---
'@oakoss/ui': patch
---

A Drawer that an app opens again while it's still closing comes back to where it was. Before, it closed again on its own, and in Chrome it could stay off screen over the page, where nothing under it could be clicked.
