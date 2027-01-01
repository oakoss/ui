---
'@oakoss/ui': patch
---

Text that was too faint in Catppuccin's light theme now reaches 4.5:1. Unselected tabs take the muted text color, as they did in dark mode, so they're a little darker in every light theme. Sidebar's group labels get their strength from the theme's new `--sidebar-label-opacity`, which only Catppuccin light raises; to get it, add your Catppuccin theme item again, or `themes` if you switch themes at runtime. The box behind a shortcut key in a tooltip is slightly fainter in light themes.
