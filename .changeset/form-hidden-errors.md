---
'@oakoss/ui': patch
---

Submitting a Form whose first error is in a closed Accordion or Collapsible opens the section and focuses the field, under native and aria validation. Before, a field there was skipped, and with no other error the submit did nothing the user could see. An error the form can't show, such as one in an inactive tab kept mounted, is read out if no other field can take focus.
