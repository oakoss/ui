---
'@oakoss/ui': patch
---

A Drawer finishes opening and closing when something interrupts its slide, such as an update or a scroll while it moves. Before, one stopped as it opened could stay at the edge of the screen with the page behind it blocked, and `Escape` didn't close it.
