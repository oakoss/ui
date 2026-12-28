---
'@oakoss/ui': minor
---

Combobox says when a search fails. It used to keep showing the previous search's results, or "No results". Pass `onRetry` for a Try again row that keeps what was typed; a failed next page gets one too. While the first results load, the list shows a spinner instead of "No results".
