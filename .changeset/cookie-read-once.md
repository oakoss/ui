---
'@oakoss/ui': patch
---

`Sidebar` and `Resizable` no longer make React log "The result of getSnapshot should be cached" in development when saving their state lands during a render.
