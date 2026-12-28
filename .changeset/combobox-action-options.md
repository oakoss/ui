---
'@oakoss/ui': minor
---

A Combobox option with `onAction` keeps the typed text and an option the action chooses. They used to be cleared as the list closed, so an "Add" option left the field empty. The list now stays open until an option is chosen, `Escape` is pressed or focus leaves the field, and Tab no longer runs the action.
