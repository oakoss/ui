---
'@oakoss/ui': patch
---

NumberField keeps the right number. Compact, scientific and engineering `notation`, and `numberingSystem`, in `formatOptions` lost it: 2.5M turned into 0 on a step, and 7K into 7. They no longer type-check, and the field shows the whole number in the locale's digits. Options typed `Intl.NumberFormatOptions` need the new `NumberFieldFormat` type, and a wrapper needs this `NumberFieldProps` rather than React Aria's.
