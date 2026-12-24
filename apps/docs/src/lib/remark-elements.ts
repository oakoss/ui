import type { File, Node } from './expansion-output';

export type Cell = Node | string;

type DocsElement = {
  // The attribute `expand` is given; without one, it gets an empty string.
  attribute?: string;
  expand: (file: File, node: Node, value: string) => Node;
};

export function code(value: string): Node {
  return { type: 'inlineCode', value };
}

// A table's own entry, so a name like `toString` isn't read off the prototype.
export function own<T>(table: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined;
}

/**
A remark plugin that replaces each named element in a page.
*/
export function remarkElements(elements: Record<string, DocsElement>) {
  const transform = (file: File, node: Node): Node => {
    const element =
      node.type === 'mdxJsxFlowElement' && node.name !== undefined
        ? own(elements, node.name)
        : undefined;
    if (element !== undefined) {
      return element.expand(file, node, valueOf(node, element));
    }
    if (node.children) {
      node.children = node.children.map((child) => transform(file, child));
    }
    return node;
  };
  return () => (tree: Node, file: File) => {
    transform(file, tree);
  };
}

// Search indexes paragraphs, and a table has none, so each row becomes one.
export function searchable(node: Node, rows: Cell[][]): Node {
  const contents = rows
    .slice(1)
    .map((row) => ({ content: row.map((cell) => cellText(cell)).join(' ') }));
  return { ...node, data: { structuredData: { contents } } };
}

export function table(rows: Cell[][]): Node {
  return {
    children: rows.map((row) => ({
      children: row.map((cell) => ({
        children: typeof cell === 'string' ? inline(cell) : [cell],
        type: 'tableCell',
      })),
      type: 'tableRow',
    })),
    type: 'table',
  };
}

function cellText(cell: Cell): string {
  return typeof cell === 'string'
    ? cell.replaceAll('`', '')
    : (cell.value ?? '');
}

// Descriptions mark names with backticks, so a string cell's backticked
// parts become inline code.
function inline(text: string): Node[] {
  return text
    .split('`')
    .map((part, index) =>
      index % 2 === 1 ? code(part) : { type: 'text', value: part },
    )
    .filter(({ value }) => value !== '');
}

function valueOf(node: Node, element: DocsElement): string {
  const { attribute } = element;
  if (attribute === undefined) return '';
  const value = node.attributes?.find(({ name }) => name === attribute)?.value;
  if (typeof value !== 'string') {
    throw new TypeError(`<${node.name ?? ''}> needs a ${attribute}`);
  }
  return value;
}
