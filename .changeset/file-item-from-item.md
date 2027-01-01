---
'@oakoss/ui': minor
---

FileField's `FileItem` takes Item's props, so with an `href` a row opens a file that's already uploaded, and controls inside the row still work. Rows are a little taller, to match Item. Removing a file moves focus past rows whose remove button is disabled or missing. `FileList` and `FileItem` are now `<div>`s, so don't put a `FileItem` in your own `<ul>`, or return an `<li>` from `renderItem`. The preview's `data-slot` is now `item-media`, not `file-item-preview`. Adding `file-field` installs `item` too.
