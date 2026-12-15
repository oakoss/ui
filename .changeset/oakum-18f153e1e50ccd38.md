---
'@oakoss/ui': minor
---

Components need React 19.2 or later: the react and react-dom peer ranges are now ^19.2.0, since components read their latest values from effects with useEffectEvent. The use-latest, use-css-vars and use-media-query hooks are gone: an app that installed them can delete them once it updates the components that used them.
