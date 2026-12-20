---
'@oakoss/ui': minor
---

Field Validation ships two files: `hooks/use-field-validation.ts` (error timing, submit attempts and Form's pending state, replacing `hooks/use-error-timing.ts` and `lib/form-controls.ts`) and the `report-value-missing` component file, which now also holds `useFieldRequirement` and its types from `hooks/use-field-requirement.ts`. `formControls` and `isNode` are no longer exported, and `isHTMLElement` is renamed `isHTMLOrSVGElement`. To update, add Form and every field you use again with `--overwrite`, then delete the three old files; a field left on them doesn't get Form's `errorTiming` or its pending state.
