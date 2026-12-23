---
'@oakoss/ui': patch
---

Tooltip, Popover and everything built on them (menus, selects, comboboxes, date pickers, hover cards) slide along with their trigger when it moves while they're open, such as when content loads above it. They stayed behind unless something resized. Popovers, menus and lists also keep their full height on iPhone and iPad, where they could shrink to an empty sliver while the page was zoomed in or the keyboard was open. The code sits in `use-overlay-open`, which Popover now installs too, so take the new copy of that hook when you update.
