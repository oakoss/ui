---
'@oakoss/ui': patch
---

A Drawer swiped away from one of its `snapPoints` closes, and calls `onOpenChange`. Before, on a phone it was left off screen with the page behind it blocked. One whose `isOpen` stays `true` after a swipe slides back, where it was left off screen too.
