---
'@oakoss/ui': patch
---

Components look right in a left-to-right part of a right-to-left page. A selected `Switch`'s thumb slid out of its track there, and the arrows in `Calendar`, `Pagination`, `Breadcrumb`, `Carousel`, menus and the data table pointed backwards.

Tailwind's `rtl:` and `ltr:` now follow the nearest `dir="ltr"` or `dir="rtl"`, in your own classes too, but not `dir="auto"`. Updating any component installs this. If you define your own `rtl` or `ltr` variant, move it below ours.
