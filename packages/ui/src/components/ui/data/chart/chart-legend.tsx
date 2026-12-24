import type { ChartPoint } from '@tanstack/charts';

import { type CSSProperties, useEffect } from 'react';
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/data/table';
import { buttonStyles } from '#/components/ui/inputs/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '#/components/ui/layout/collapsible';
import { cn, cx } from '#/lib/cx';

import { chartStrings } from './chart';
import {
  axisText,
  categoryText,
  chartSeriesKeys,
  type ChartTableModel,
  chartTableModel,
  configText,
  seriesText,
} from './chart-core';
import { useChart } from './use-chart';

export type ChartLegendProps = (
  | {
      // A plain list of the series, with no toggles to name.
      isStatic: true;
      label?: never;
    }
  | {
      isStatic?: false;
      // Names the toolbar of toggles.
      label?: string;
    }
) & { className?: string };

const legendStyles =
  'flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs';

export type ChartTableProps = {
  // Heads the column of categories, such as months.
  categoryLabel?: string;
  className?: string;
  defaultExpanded?: boolean;
  // Names the button that shows the table.
  label?: string;
  // Heads the series column of a table with a row per point.
  seriesLabel?: string;
  // Heads the values' column of a table with a row per point.
  valueLabel?: string;
};

type ChartSceneTableProps = {
  categoryLabel: string;
  points: readonly ChartPoint[];
  seriesLabel: string;
  valueLabel: string;
};

type ChartTableText = Record<
  'category' | 'cell' | 'series',
  (point: ChartPoint) => string
>;

// The config's series, each a toggle that hides its series and highlights it
// on hover and focus. A single series has nothing to compare, so it's listed.
export function ChartLegend({
  className,
  isStatic = false,
  label,
}: ChartLegendProps) {
  const strings = useStrings('chart', chartStrings);
  const { config, hidden, setHidden } = useChart();
  const series = chartSeriesKeys(config);
  if (isStatic || series.length < 2) {
    return (
      <ul className={cn(legendStyles, className)} data-slot="chart-legend">
        {series.map((key) => (
          <li className="flex items-center gap-1.5" key={key}>
            <ChartLegendSwatch color={config[key]?.color} />
            {config[key]?.label ?? key}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ToggleButtonGroup
      aria-label={label ?? strings.legendLabel}
      className={cx(legendStyles, className)}
      data-slot="chart-legend"
      onSelectionChange={(visible) => {
        setHidden(new Set(series.filter((key) => !visible.has(key))));
      }}
      selectedKeys={series.filter((key) => !hidden.has(key))}
      selectionMode="multiple"
    >
      {series.map((key) => (
        <ChartLegendItem id={key} isHidden={hidden.has(key)} key={key} />
      ))}
    </ToggleButtonGroup>
  );
}

// The values each plot in the container drew, behind a disclosure: a row per
// category and a column per series where that holds every value, else a row
// per point. A hidden series leaves the table too.
export function ChartTable({
  categoryLabel,
  className,
  label,
  seriesLabel,
  valueLabel,
  ...props
}: ChartTableProps) {
  const { scenes } = useChart();
  const strings = useStrings('chart', chartStrings);
  return (
    <Collapsible
      className={cn('flex flex-col gap-2', className)}
      data-slot="chart-table"
      {...props}
    >
      <CollapsibleTrigger
        className={cn(
          buttonStyles({ intent: 'neutral', size: 'sm', variant: 'ghost' }),
          'group self-start',
        )}
      >
        <Icon.ChevronDown className="transition-transform group-aria-expanded:rotate-180 motion-reduce:transition-none" />
        {label ?? strings.tableLabel}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-4">
          {[...scenes].map(([id, scene]) =>
            scene.points.length === 0 ? null : (
              <ChartSceneTable
                categoryLabel={categoryLabel ?? strings.categoryLabel}
                key={id}
                points={scene.points}
                seriesLabel={seriesLabel ?? strings.seriesLabel}
                valueLabel={valueLabel ?? strings.valueLabel}
              />
            ),
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

// A hidden item, like TanStack's, takes no highlight, so hovering it leaves a
// focused item's in place; an item that hides or unmounts gives its own up.
function ChartLegendItem({ id, isHidden }: { id: string; isHidden: boolean }) {
  const { config, highlighter } = useChart();
  useEffect(() => {
    if (isHidden) highlighter.release(id);
    return () => highlighter.release(id);
  }, [highlighter, id, isHidden]);
  return (
    <ToggleButton
      className={cx(
        'outline-hidden focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
        'group flex min-h-6 min-w-6 cursor-default items-center gap-1.5 rounded-sm px-1 text-foreground not-data-selected:text-muted-foreground not-data-selected:line-through',
      )}
      data-slot="chart-legend-item"
      id={id}
      onBlur={() => highlighter.highlight('keyboard', null)}
      onFocus={() => {
        if (!isHidden) highlighter.highlight('keyboard', id);
      }}
      onHoverEnd={() => highlighter.highlight('pointer', null)}
      onHoverStart={() => {
        if (!isHidden) highlighter.highlight('pointer', id);
      }}
    >
      <ChartLegendSwatch color={config[id]?.color} />
      {config[id]?.label ?? id}
    </ToggleButton>
  );
}

// Forced colors would repaint the swatch as the page color.
function ChartLegendSwatch({ color }: { color: string | undefined }) {
  const style: CSSProperties & Record<'--swatch', string> = {
    '--swatch': color ?? 'currentColor',
  };
  return (
    <span
      aria-hidden="true"
      className="size-2.5 shrink-0 rounded-xs border-2 border-(--swatch) bg-(--swatch) forced-color-adjust-none group-not-data-selected:bg-transparent"
      data-slot="chart-legend-swatch"
      style={style}
    />
  );
}

function ChartSceneTable({
  categoryLabel,
  points,
  seriesLabel,
  valueLabel,
}: ChartSceneTableProps) {
  const { config, format, title } = useChart();
  const model = chartTableModel(points);
  const isSeriesColumn = model.kind === 'points' && model.hasSeries;
  const text: ChartTableText = {
    category: (point) => categoryText(point, model.axis, config, format),
    cell: (point) => axisText(point, model.axis === 'x' ? 'y' : 'x', format),
    series: (point) => seriesText(point, config),
  };
  return (
    <Table size="sm">
      <TableCaption className="sr-only">{title}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">{categoryLabel}</TableHead>
          {model.kind === 'series' ? (
            model.series.map((key) => (
              <TableHead align="end" key={String(key)} scope="col">
                {configText(config, String(key), String(key))}
              </TableHead>
            ))
          ) : (
            <>
              {isSeriesColumn ? (
                <TableHead scope="col">{seriesLabel}</TableHead>
              ) : null}
              <TableHead align="end" scope="col">
                {valueLabel}
              </TableHead>
            </>
          )}
        </TableRow>
      </TableHeader>
      <ChartSceneTableBody
        isSeriesColumn={isSeriesColumn}
        model={model}
        text={text}
      />
    </Table>
  );
}

function ChartSceneTableBody({
  isSeriesColumn,
  model,
  text,
}: {
  isSeriesColumn: boolean;
  model: ChartTableModel;
  text: ChartTableText;
}) {
  return (
    <TableBody>
      {model.kind === 'series'
        ? model.rows.map(({ category, cells }) => (
            <TableRow key={category.key}>
              <TableHead scope="row">{text.category(category)}</TableHead>
              {model.series.map((key) => {
                const cell = cells.get(key);
                return (
                  <TableCell align="end" key={String(key)}>
                    {cell ? text.cell(cell) : null}
                  </TableCell>
                );
              })}
            </TableRow>
          ))
        : model.points.map((point) => (
            <TableRow key={point.key}>
              <TableHead scope="row">{text.category(point)}</TableHead>
              {isSeriesColumn ? (
                <TableCell>{text.series(point)}</TableCell>
              ) : null}
              <TableCell align="end">{text.cell(point)}</TableCell>
            </TableRow>
          ))}
    </TableBody>
  );
}
