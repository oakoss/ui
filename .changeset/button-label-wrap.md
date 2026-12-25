---
'@oakoss/ui': patch
---

A Button's label wraps, and the button grows, once it's as wide as its container, so long, translated or enlarged labels no longer run off a phone's screen. A label that fits looks as it did, and so do Toggle, Pagination and links styled with `buttonStyles`, which keep one line. To keep one line anyway, pass `className="max-w-none whitespace-nowrap"`; to make one shorter than its size, set `min-h-*` as well as `h-*`.
