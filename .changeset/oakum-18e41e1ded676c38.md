---
'@oakoss/ui': minor
---

chartColor returns undefined for a config with no series, so its return type now includes undefined. The chart item installs a new `use-stable-value` hook.
