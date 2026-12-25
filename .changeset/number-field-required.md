---
'@oakoss/ui': patch
---

A required Number Field blocks the submit in two cases where it didn't, under the browser's own validation: when it joins a form from outside through `form`, and when a keyboard shortcut submits a partial entry such as "-", which now empties and shows the error.
