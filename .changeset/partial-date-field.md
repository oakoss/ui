---
'@oakoss/ui': minor
---

`PartialDateField` takes a date someone may know only in part. It reads a year, a month and a year, a month and a day or a whole date typed any usual way, in the user's language or English, and shows what it understood. When two dates fit, as with `3/4/1902`, it asks instead of picking one. Its value holds the text and the date, and `read` lets an app add words of its own, such as `about`.

The reader installs without the field, as `read-date`, for imports and servers.
