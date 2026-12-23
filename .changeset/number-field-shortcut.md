---
'@oakoss/ui': patch
---

Number Field empties when a keyboard shortcut submits the form over a partial entry such as "-". Under aria validation, a required one also says to enter a number. The form already sent an empty value, but the field put its last number back, so a saved number could be cleared with nothing to show it.
