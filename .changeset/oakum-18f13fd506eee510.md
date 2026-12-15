---
'@oakoss/ui': minor
---

`Form` announces, through a polite live region, an error that shows after the user has left its field, with the field's label, so screen reader users hear it after moving on. Errors a submit shows aren't announced, since focus moves to the first one; with `focusInvalid={false}`, the first is read out instead. The `Form` must use `validationBehavior="aria"`.
