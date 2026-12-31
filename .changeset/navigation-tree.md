---
'@oakoss/ui': minor
---

`NavigationTree` is for browsing links in folders that open and close. Each row is a real link that goes through the app's router, the folders above the current page open by themselves, and a folder can load as it opens, say it couldn't and be tried again. Every key works from a link, focus keeps its place when rows load or go, and it holds thousands of rows inside React Aria's `Virtualizer`.
