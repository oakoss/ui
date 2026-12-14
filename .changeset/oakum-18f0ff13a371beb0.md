---
'@oakoss/ui': minor
---

Add Form: after a submit attempt it focuses the first invalid field, including errors from a server or a form library that arrive later. Pass `isPending` while your submit runs, or use a React action: its submit buttons show it, and it ignores another submit until it ends. A submit Button now turns pending by itself while its form's React action runs.
