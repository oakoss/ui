import {
  axes,
  chartRoleMeta,
  type ChartSeries,
  contrastMinimum,
  contrastPairs,
  derivedRoleMeta,
  derivedRoles,
  families,
  intentRoleKinds,
  intentRoleMeta,
  intentStepRuleText,
} from '@oakoss/tokens';

import { recordExpansion, recordMarkdown } from './expansion-output';
import {
  type Cell,
  code,
  own,
  remarkElements,
  searchable,
  table,
} from './remark-elements';
import { tokenReference } from './token-reference';
import { groupValues, type TokenValue } from './token-values';

const family = families[axes.family.default];

/**
Writes `<TokenTable group>` into the `.md` output as a Markdown table of the
default family's light and dark values, while the page keeps the live
table. Expands `<TokenRules set>` into a table on the page and in the
output alike. Both give search one record per table row.
*/
export const remarkTokenDocs = remarkElements({
  TokenRules: {
    attribute: 'set',
    expand: (file, node, set) => {
      const rules = own(ruleSets, set);
      if (rules === undefined) throw new Error(`no token rules "${set}"`);
      const rows = rules();
      return searchable(recordExpansion(file, node, table(rows)), rows);
    },
  },
  TokenTable: {
    attribute: 'group',
    expand: (file, node, group) => {
      const rows = tokenValues(group);
      recordMarkdown(file, node, markdownTable(rows));
      return searchable(node, rows);
    },
  },
});

const ruleSets: Record<string, () => Cell[][]> = {
  charts: chartRows,
  contrast: contrastRows,
  derived: derivedRows,
  intent: intentRows,
  neutral: neutralRows,
};

function cell(token: TokenValue | undefined): string {
  return `\`${token?.source ?? ''}\` \`${token?.color ?? ''}\``;
}

function chartRows(): Cell[][] {
  const { charts } = family;
  return [
    ['Token', 'Description', `${family.name}'s color`],
    ...Object.entries(chartRoleMeta).map(([role, meta], index) => [
      code(`--${role}`),
      described(meta),
      charts.kind === 'ramp'
        ? `Step ${charts.steps[index] ?? ''} of the ${charts.source.intent ?? charts.source.hue} scale`
        : seriesText(charts.series[index]),
    ]),
  ];
}

function contrastRows(): Cell[][] {
  return [
    ['Text', 'Background', 'Minimum'],
    ...contrastPairs
      .filter(({ kind }) => kind !== 'decorative')
      .map(({ background, foreground, kind }) => [
        code(`--${foreground}`),
        code(`--${background}`),
        `${contrastMinimum[kind]}:1`,
      ]),
  ];
}

function defaultFamilyTokens(groupId: string) {
  const values = (flavor: string) =>
    groupValues(tokenReference(), groupId, { family: family.id, flavor })
      .values;
  return { dark: values('dark'), light: values('light') };
}

function derivedRows(): Cell[][] {
  const targets = new Map<string, string>(Object.entries(derivedRoles));
  return [
    ['Token', 'Follows', 'Description'],
    ...Object.entries(derivedRoleMeta).map(([role, meta]) => [
      code(`--${role}`),
      targets.has(role)
        ? code(`--${targets.get(role) ?? ''}`)
        : 'Primary scale',
      described(meta),
    ]),
  ];
}

// The rule tables read the role metadata directly; the token reference's
// rows arrive with the two already joined.
function described({
  description,
  usage,
}: {
  description: string;
  usage?: string;
}): string {
  return usage === undefined ? description : `${description} ${usage}`;
}

function intentRows(): Cell[][] {
  const intentName = '{intent}';
  return [
    ['Token', 'Description', 'Step'],
    ...intentRoleKinds.map((kind) => [
      code(kind === 'fill' ? `--${intentName}` : `--${intentName}-${kind}`),
      described(intentRoleMeta[kind]),
      intentStepRuleText[kind],
    ]),
  ];
}

function markdownRow(row: Cell[]): string {
  const cells = row.map((cell) =>
    typeof cell === 'string' ? cell : `\`${cell.value ?? ''}\``,
  );
  return `| ${cells.join(' | ')} |`;
}

function markdownTable(rows: Cell[][]): string {
  const [head = [], ...body] = rows;
  return [
    markdownRow(head),
    `| ${head.map(() => '---').join(' | ')} |`,
    ...body.map((row) => markdownRow(row)),
  ].join('\n');
}

// Each family maps these by hand, so the table shows the default family's.
function neutralRows(): Cell[][] {
  const { dark, light } = defaultFamilyTokens('neutral');
  return [
    ['Token', 'Description', `${family.name} light`, `${family.name} dark`],
    ...light.map((token, index) => [
      code(`--${token.name}`),
      token.description,
      code(token.source),
      code(dark[index]?.source ?? ''),
    ]),
  ];
}

function seriesText(series: ChartSeries<string> | undefined): string {
  if (series === undefined) return '';
  const { hue, steps } = series;
  return `${hue} ${steps.light} (light), ${steps.dark} (dark)`;
}

function tokenValues(groupId: string): Cell[][] {
  const { dark, light } = defaultFamilyTokens(groupId);
  return [
    ['Token', `${family.name} light`, `${family.name} dark`, 'Description'],
    ...light.map((token, index) => [
      code(`--${token.name}`),
      cell(token),
      cell(dark[index]),
      token.description,
    ]),
  ];
}
