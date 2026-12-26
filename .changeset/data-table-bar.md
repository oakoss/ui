---
'@oakoss/ui': patch
---

Data Table's bar for selected rows uses the new Toolbar, so pressing Tab to leave it no longer opens the last button's tooltip for a moment. Its Buttons keep focus when they disable themselves. It takes `div` props now, so `orientation`, `render`, a function `style` and `slot={null}` are gone.
