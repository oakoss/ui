---
'@oakoss/ui': minor
---

`DatePicker` and `DateRangePicker` open their calendar in a `Drawer` on phones and most tablets held sideways, titled with the field's label, with one month and days that fill the width. A picker with a time now stays open after a day is picked, on every screen, so the time can be changed too; the day is saved at once, as before, and `shouldCloseOnSelect` closes the picker instead. `DatePickerContent` takes a `title` for the drawer and no longer takes `isOpen`, `defaultOpen` or `onOpenChange`, which belong on the picker, and `useMediaQuery` is its own `media-query` item. `Drawer` keeps a text field above an iPhone's keyboard whether or not Safari scrolls the page for it, and no longer stays open when it closes as the keyboard goes.
