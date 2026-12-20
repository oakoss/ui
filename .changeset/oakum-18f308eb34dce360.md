---
'@oakoss/ui': minor
---

Field Validation keeps its shared code in one file, `hooks/use-field-validation.ts`, which replaces `hooks/use-error-timing.ts`, `hooks/use-field-requirement.ts` and `lib/form-controls.ts` with the same exports. To update, add Form and every field you use again with `--overwrite`, then delete the three old files; a field left on the old files reads its own `ErrorTimingContext`, so Form's `errorTiming` no longer reaches it, and a submit Form blocks while pending still counts as an attempt there.
