---
'@oakoss/ui': minor
---

`SelectRoot` and `ComboboxRoot` wrap a custom layout, in place of React Aria's `Select` and `ComboBox`. With them a required field left empty shows its error under aria validation, and `errorTiming` and `requiredLabel` work. Layouts on React Aria's own keep working as they do now, without that error.
