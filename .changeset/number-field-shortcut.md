---
'@oakoss/ui': patch
---

Number Field empties when a keyboard shortcut submits the form over a partial entry such as "-", and a required one shows its error. Under the browser's own validation, that also stops the submit. The form already sent an empty value, but the field put its last number back, so a saved number could be cleared with nothing to show it.
