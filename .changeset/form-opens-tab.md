---
'@oakoss/ui': patch
---

Submitting a Form whose first error is in an unselected tab that stays mounted (`shouldForceMount`) selects the tab and focuses the field. The error was only read out before. Take the new Tabs along with Form.
