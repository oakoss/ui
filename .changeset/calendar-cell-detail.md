---
'@oakoss/ui': minor
---

`Calendar`, `RangeCalendar` and the date pickers' `calendarProps` take `cellDetail`, text a screen reader reads after a day's date: "Saturday, March 14, 2026, $129". Use it for anything `renderCell` shows, such as a price or a dot, which only sighted people got. `CalendarCell` takes `detail` for a grid of your own.
