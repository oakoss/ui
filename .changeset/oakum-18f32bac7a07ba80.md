---
'@oakoss/ui': patch
---

Components type check in apps that turn on `exactOptionalPropertyTypes`, and in apps that build declaration files: optional props accept an explicit `undefined`, values passed on to React Aria leave out undefined ones, and hooks whose inferred types named React Aria or Embla internals declare their return types. Input OTP now lists `react-aria`. Sidebar Trigger's type now rejects `aria-labelledby` and `aria-controls`, and Sidebar Rail's `aria-labelledby`, which they always replaced. The installation page says to remove `lucide-react` when you use another icon library.
