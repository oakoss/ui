import { recordExpansion } from './expansion-output';
import {
  type Cell,
  code,
  remarkElements,
  searchable,
  table,
} from './remark-elements';
import { type StringRow, stringRows, stringsFile } from './string-reference';

const audiences: Record<StringRow['note']['audience'], string> = {
  both: 'Both',
  reader: 'Screen reader only',
  screen: 'Visible',
};

/**
Expands `<StringTable group>` into a group's strings and `<StringsFile>` into
the file an app copies, both read from the components.
*/
export const remarkStringDocs = remarkElements({
  StringsFile: {
    expand: (file, node) =>
      recordExpansion(file, node, {
        lang: 'ts',
        meta: 'title="strings/fr.ts"',
        type: 'code',
        value: stringsFile(),
      }),
  },
  StringTable: {
    attribute: 'group',
    expand: (file, node, group) => {
      const rows: Cell[][] = [
        ['String', 'English', 'Shown', 'Where'],
        ...stringRows(group).map(({ english, key, note, params }) => [
          code(params.length === 0 ? key : `${key}(${params.join(', ')})`),
          english ?? 'Set elsewhere',
          audiences[note.audience],
          note.where,
        ]),
      ];
      return searchable(recordExpansion(file, node, table(rows)), rows);
    },
  },
});
