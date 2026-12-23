---
'@oakoss/ui': patch
---

Fields use 16px text on touch screens, so Safari on iPhone and iPad no longer zooms the page when you tap one. It covers text fields, textareas, native selects, date and time fields, comboboxes, number and search fields and Command. Desktop sizes don't change. If you pass a larger text size to `Input` or `Textarea`, set it for touch too, such as `text-lg pointer-coarse:text-lg`.
