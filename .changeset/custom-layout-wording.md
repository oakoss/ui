---
'@oakoss/ui': patch
---

A field laid out by its children now shows `requiredLabel`, or your app's wording from `StringsProvider`, when it's left empty under the browser's own validation. It showed the browser's message instead. Date and time fields show their own message there too, such as "Enter a date."
