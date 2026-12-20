---
'@oakoss/ui': minor
---

Components that use `isEmptyNode` install `lib/empty-node.ts` through one shared `empty-node` item instead of copying it; the file and its path don't change.
