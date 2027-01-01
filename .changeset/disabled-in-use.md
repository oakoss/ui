---
'@oakoss/ui': minor
---

A Select, Combobox, DropdownMenu, DatePicker, DateRangePicker or PartialDateField that's disabled while its list, menu or calendar is open closes it at once, and no pick counts after that. Before, the pick still went through, and a half-picked date range could be saved. A Combobox that turns read-only does the same, and either way takes back what was typed. The control keeps focus, also when an app disables it to save a pick, so Tab goes on to the next field rather than to the top of the page, and focus is still there once it's enabled. A button that opened a dialog, sheet or drawer gets focus back the same way if it's disabled by the time that closes. Until focus moves on, it has `aria-disabled` in place of `disabled`, and fades less, so its outline shows. With `selectionMode="multiple"`, save when the list closes, not on each change.
