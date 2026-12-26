---
'@oakoss/ui': patch
---

The footers of Dialog, Alert Dialog, Sheet and Drawer keep their buttons in the order you write them on a phone, so the keyboard reaches them the way they read. The buttons fill the width side by side, and stack when they don't fit. Before, they stacked with the last button on top, against the focus order. A small Alert Dialog keeps its two columns. A label too long for the footer wraps, and on wider screens so do buttons that don't fit in the row.
