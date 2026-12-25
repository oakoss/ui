---
'@oakoss/ui': patch
---

A Button with a long, translated or enlarged label can wrap instead of running off a phone's screen: pass `className="max-w-full whitespace-normal"`, and the button grows with its label. A link styled with `buttonStyles` takes the same classes. Labels keep one line by default. A Button's height is now a minimum, so making one shorter than its size takes `min-h-*` as well as `h-*`, and content taller than a line of text, such as an avatar, can make one taller.
