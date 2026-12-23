---
'@oakoss/ui': patch
---

Tooltip, Popover and everything built on them (menus, selects, comboboxes, date pickers, hover cards) slide along with their trigger when it moves while they're open, such as when content loads above it. They stayed behind unless something resized. The code sits in `use-overlay-open`, which Popover now installs too, so take the new copy of that hook when you update.
