import type {
  ChartColorOptions,
  ChartControl,
  ChartFocusRingOptions,
  ChartHostControlExtension,
  ChartKey,
  ChartPoint,
  ChartPositionScaleOptions,
  ChartScene,
  ChartTooltipContent,
  ChartTooltipOptions,
  ChartValue,
  DomChartDefinition,
} from '@tanstack/charts';
import type { ComponentType, ReactNode } from 'react';

import { controlledSignal } from '@tanstack/charts/interaction/signal';
import {
  interactiveColorLegend,
  type InteractiveColorLegendChange,
} from '@tanstack/charts/legend';

import { defined } from '#/lib/cx';

// Each key names a series or category; an entry with a color is a series.
export type ChartConfig = Record<
  string,
  { color?: string; icon?: ComponentType; label?: ReactNode }
>;

export type ChartHighlighter = {
  control: ChartControl;
  highlight: (source: ChartHighlightSource, series: ChartKey | null) => void;
  // Clears a series from every source, for an item that goes away without
  // a blur or hover end.
  release: (series: ChartKey) => void;
};

export type ChartHighlightSource = 'keyboard' | 'pointer';

type ChartHighlightHost = {
  scene?: ChartScene;
  setStateFocus: Parameters<
    ChartHostControlExtension['create']
  >[0]['setStateFocus'];
};

// Dims every series but the one the legend highlights. Add it to each mark's
// `states`.
export const chartSeriesStates = [
  { style: { opacity: 0.25 }, when: { focus: 'unmatched', source: 'legend' } },
] as const;

// chartSeriesStates, and an outline on the focused bar in place of the focus
// ring's dot; set the definition's `focusRing: false` with it.
export const chartBarStates = [
  ...chartSeriesStates,
  {
    style: { stroke: 'var(--chart-focus)', strokeWidth: 3 },
    when: { focus: 'primary', source: ['keyboard', 'pointer', 'restored'] },
  },
] as const;

export type ChartDefaults = {
  color?: ChartColorOptions | undefined;
  content: NonNullable<ChartTooltipOptions['content']>;
  control: ChartControl;
  // Formats a numeric axis's ticks when it sets no `format`.
  tickFormat: (value: number) => string;
};

// What a responsive definition's `chart` returns, and the part of a static one
// the defaults fill.
type ChartSpec = ReturnType<
  Extract<DomChartDefinition, { chart: unknown }>['chart']
>;

type ChartSpecMark = ChartSpec['marks'][number];

// TanStack's color scale for the config's series. Its legend draws nothing and
// removes hidden series after the scales resolve, so the axes keep their
// domain; TanStack hides only series a mark's `color` channel names.
export function chartColor(
  config: ChartConfig,
  hidden: Iterable<string> = [],
): ChartColorOptions | undefined {
  const keys = chartSeriesKeys(config);
  if (keys.length === 0) return undefined;
  const hiddenKeys = new Set(hidden);
  const visible: readonly string[] = keys.filter((key) => !hiddenKeys.has(key));
  // Only the visibility test is borrowed; its buttons, which would propose
  // changes, never render.
  const { filterMark, seriesVisible } = interactiveColorLegend({
    visible: controlledSignal<
      readonly string[],
      InteractiveColorLegendChange<string>
    >(visible, () => {
      // ChartLegend owns changes.
    }),
  });
  return {
    domain: keys,
    legend: {
      ...defined({ filterMark, seriesVisible }),
      height: () => 0,
      render: () => ({ children: [], key: 'chart-series', kind: 'group' }),
    },
    range: keys.map((key) => config[key]?.color ?? 'currentColor'),
  };
}

export function chartSeriesKeys(config: ChartConfig) {
  return Object.keys(config).filter((key) => config[key]?.color !== undefined);
}

// Dims through TanStack's inline-state focus, which leaves real focus and the
// tooltip alone. The pointer's series wins over the keyboard's, as in
// TanStack's own legend. A hidden series has no points, so it dims nothing.
export function createChartHighlighter(): ChartHighlighter {
  const active: Record<ChartHighlightSource, ChartKey | null> = {
    keyboard: null,
    pointer: null,
  };
  const hosts = new Set<ChartHighlightHost>();

  const paint = (host: ChartHighlightHost) => {
    paintSeries(host, active.pointer ?? active.keyboard);
  };

  const extension: ChartHostControlExtension = {
    create: ({ setStateFocus }) => {
      const host: ChartHighlightHost = { setStateFocus };
      hosts.add(host);
      return {
        destroy: () => {
          hosts.delete(host);
          setStateFocus(null);
        },
        update: (_control, scene) => {
          host.scene = scene;
          paint(host);
        },
      };
    },
    id: 'chart-highlight',
  };

  return {
    control: {
      id: 'chart-highlight',
      resolve: () => ({ controls: [{ extension, key: 'chart-highlight' }] }),
    },
    highlight: (source, series) => {
      active[source] = series;
      for (const host of hosts) paint(host);
    },
    release: (series) => {
      for (const source of ['keyboard', 'pointer'] as const) {
        if (Object.is(active[source], series)) active[source] = null;
      }
      for (const host of hosts) paint(host);
    },
  };
}

function paintSeries(host: ChartHighlightHost, series: ChartKey | null) {
  const group =
    series === null
      ? []
      : (host.scene?.points.filter((point) => Object.is(point.group, series)) ??
        []);
  const [primary] = group;
  host.setStateFocus(
    primary ? { group, pinned: false, primary, source: 'legend' } : null,
  );
}

// A ring in the page's own colors shows on any series color. ChartPlot sets
// both variables, to system colors in forced colors.
export const chartFocusRing: ChartFocusRingOptions = {
  fill: 'var(--chart-focus-fill)',
  radius: 5,
  stroke: 'var(--chart-focus)',
  strokeWidth: 2,
};

export type ChartAxis = 'x' | 'y';

export type ChartTableModel =
  | {
      axis: ChartAxis;
      // Some point names a series, so the rows take a series column.
      hasSeries: boolean;
      kind: 'points';
      points: readonly ChartPoint[];
    }
  | {
      axis: ChartAxis;
      kind: 'series';
      rows: readonly ChartTableRow[];
      series: readonly ChartKey[];
    };

export type ChartTableRow = {
  category: ChartPoint;
  cells: ReadonlyMap<ChartKey, ChartPoint>;
};

// A point's text along an axis, as TanStack's tooltip reports it: a bar or
// area with a baseline gives its length, a range its two ends.
export function axisText(
  point: ChartPoint,
  axis: ChartAxis,
  format: (value: ChartValue) => string,
): string {
  const [start, end, interval] =
    axis === 'x'
      ? [point.x1Value, point.x2Value, point.xInterval]
      : [point.y1Value, point.y2Value, point.yInterval];
  if (
    interval === 'difference' &&
    typeof start === 'number' &&
    typeof end === 'number'
  ) {
    return format(end - start);
  }
  if (
    interval === 'range' &&
    start !== undefined &&
    end !== undefined &&
    !isSameValue(start, end)
  ) {
    return `${format(start)}–${format(end)}`;
  }
  return format(axisValue(point, axis));
}

export function axisValue<
  TXValue extends ChartValue,
  TYValue extends ChartValue,
>(
  point: ChartPoint<unknown, TXValue, TYValue>,
  axis: ChartAxis,
): TXValue | TYValue {
  return axis === 'x' ? point.xValue : point.yValue;
}

// The axis a chart's categories run along: y for bars measured along x,
// otherwise x.
export function categoryAxis(points: readonly ChartPoint[]): ChartAxis {
  return points.length > 0 && points.every((point) => isMeasuredAlongX(point))
    ? 'y'
    : 'x';
}

// A point's category along an axis as text: a category named in the config
// reads as its label.
export function categoryText(
  point: ChartPoint,
  axis: ChartAxis,
  config: ChartConfig,
  format: (value: ChartValue) => string,
): string {
  const value = axisValue(point, axis);
  return typeof value === 'string'
    ? configText(config, value, value)
    : axisText(point, axis, format);
}

// Rows by category with a column per series when each category has at most
// one point per series; otherwise, as when two marks draw one series, a row
// per point, so no value is dropped.
export function chartTableModel(
  points: readonly ChartPoint[],
): ChartTableModel {
  const axis = categoryAxis(points);
  const categoryOf = (point: ChartPoint) =>
    axis === 'x' ? point.xValue : point.yValue;
  const byPoint: ChartTableModel = {
    axis,
    hasSeries: points.some(({ group }) => group !== null),
    kind: 'points',
    points,
  };
  const series: ChartKey[] = [];
  const rows: { category: ChartPoint; cells: Map<ChartKey, ChartPoint> }[] = [];
  for (const point of points) {
    const { group } = point;
    if (group === null) return byPoint;
    if (!series.includes(group)) series.push(group);
    let row = rows.find(({ category }) =>
      isSameValue(categoryOf(category), categoryOf(point)),
    );
    if (!row) {
      row = { category: point, cells: new Map() };
      rows.push(row);
    }
    if (row.cells.has(group)) return byPoint;
    row.cells.set(group, point);
  }
  if (rows.length === 0) return byPoint;
  return { axis, kind: 'series', rows, series };
}

// The focused points as text, labeled from the config as the tooltip is: what
// TanStack's status region announces, and a chart without a tooltip too.
export function chartTooltipText(
  points: readonly ChartPoint[],
  config: ChartConfig,
  format: (value: ChartValue) => string,
): ChartTooltipContent {
  const [first] = points;
  if (!first) return { rows: [] };
  const heading = headingAxis(points);
  return {
    rows: points.map((point) => ({
      label: seriesText(point, config),
      value: rowText(point, heading, format),
    })),
    ...defined({
      title:
        heading === undefined
          ? undefined
          : categoryText(first, heading, config, format),
    }),
  };
}

// A config label as text; a label that isn't text gives way to the fallback.
export function configText(
  config: ChartConfig,
  key: string,
  fallback: string,
): string {
  const label = config[key]?.label;
  return typeof label === 'string' || typeof label === 'number'
    ? String(label)
    : fallback;
}

// The axis the tooltip's heading reads, as TanStack's own tooltip picks it:
// the one every focused point shares, none when a group shares neither, or
// y for a lone bar measured along x.
export function headingAxis(
  points: readonly ChartPoint[],
): ChartAxis | undefined {
  const [first, ...rest] = points;
  if (!first) return undefined;
  if (rest.length === 0) return isMeasuredAlongX(first) ? 'y' : 'x';
  if (rest.every((point) => isSameValue(point.xValue, first.xValue))) {
    return 'x';
  }
  if (rest.every((point) => isSameValue(point.yValue, first.yValue))) {
    return 'y';
  }
  return undefined;
}

// A bar measured along x, whose category is its y value.
export function isMeasuredAlongX(point: ChartPoint) {
  return point.xInterval === 'difference' && point.yInterval === undefined;
}

export function isSameValue(a: ChartValue, b: ChartValue) {
  return a instanceof Date && b instanceof Date
    ? Object.is(a.getTime(), b.getTime())
    : Object.is(a, b);
}

// A row's text: the axis the heading doesn't read, or both axes when there's
// no heading.
export function rowText(
  point: ChartPoint,
  heading: ChartAxis | undefined,
  format: (value: ChartValue) => string,
): string {
  if (heading === undefined) {
    return `${axisText(point, 'x', format)} · ${axisText(point, 'y', format)}`;
  }
  return axisText(point, heading === 'x' ? 'y' : 'x', format);
}

// A point's series as text, named from the config.
export function seriesText(point: ChartPoint, config: ChartConfig): string {
  const key = String(point.group ?? point.markId);
  return configText(config, key, point.groupLabel || key);
}

// Adds ChartPlot's control and defaults, keeping what the definition sets.
// Spread as defineChart(definition, options) does, whose overloads can't take
// a definition that may be static or responsive.
export function withChartDefaults<
  TDatum,
  TXValue extends ChartValue,
  TYValue extends ChartValue,
>(
  definition: DomChartDefinition<TDatum, TXValue, TYValue>,
  defaults: ChartDefaults,
): DomChartDefinition<TDatum, TXValue, TYValue> {
  const options = {
    controls: [...(definition.controls ?? []), defaults.control],
    focusRing: definition.focusRing ?? chartFocusRing,
    ...defined({
      tooltip: withTooltipContent(definition.tooltip, defaults.content),
    }),
  };
  if ('chart' in definition) {
    const { chart } = definition;
    return {
      ...definition,
      ...options,
      chart: (context) => withSpecDefaults(chart(context), defaults),
    };
  }
  return {
    ...definition,
    ...withSpecDefaults(definition, defaults),
    ...options,
  };
}

// The tooltip with the given content, unless it has none or already sets its
// own text.
export function withTooltipContent<
  TDatum,
  TXValue extends ChartValue,
  TYValue extends ChartValue,
>(
  tooltip: DomChartDefinition<TDatum, TXValue, TYValue>['tooltip'],
  content: NonNullable<ChartTooltipOptions['content']>,
): DomChartDefinition<TDatum, TXValue, TYValue>['tooltip'] {
  if (tooltip === undefined || tooltip === false) return tooltip;
  if (!('use' in tooltip)) return { content, use: tooltip };
  const { content: own, format, formatGroup, items } = tooltip;
  if (own || format || formatGroup || items) return tooltip;
  return { ...tooltip, content };
}

function isNumericScale(scale: ChartPositionScaleOptions['scale']) {
  // A D3 scale is a function with `copy`; a factory builds one with its default
  // domain: numbers for a continuous numeric scale, dates for a time scale and
  // none for a band. A TanStack scale object isn't probed.
  if (typeof scale !== 'function') return false;
  const probe: unknown =
    'copy' in scale ? scale : Reflect.apply(scale, undefined, []);
  if (typeof probe !== 'function' || !('domain' in probe)) return false;
  const { domain } = probe;
  if (typeof domain !== 'function') return false;
  const values: unknown = domain.call(probe);
  return Array.isArray(values) && typeof values[0] === 'number';
}

// A mark whose series comes from its `color` channel, and sets no states of
// its own, dims with the legend's highlight. TanStack reads a state's `data`
// only to call its functions, and chartSeriesStates has none.
function withSeriesStates(mark: ChartSpecMark): ChartSpecMark {
  return {
    ...mark,
    initialize: (context) => {
      const initialized = mark.initialize(context);
      if (
        initialized.seriesFromColor !== true ||
        initialized.states !== undefined
      ) {
        return initialized;
      }
      return {
        ...initialized,
        states: { data: [], definitions: chartSeriesStates },
      };
    },
  };
}

function withSpecDefaults(spec: ChartSpec, defaults: ChartDefaults): ChartSpec {
  return {
    ...spec,
    ...defined({ color: spec.color ?? defaults.color }),
    marks: spec.marks.map((mark) => withSeriesStates(mark)),
    scales: Object.fromEntries(
      Object.entries(spec.scales).map(([key, scale]) => [
        key,
        withTickFormat(scale, defaults.tickFormat),
      ]),
    ),
  };
}

function withTickFormat(
  options: ChartPositionScaleOptions | null,
  format: (value: number) => string,
): ChartPositionScaleOptions | null {
  if (!options || options.axis === false) return options;
  const { ticks } = options.axis ?? {};
  if (ticks === false || ticks?.format || !isNumericScale(options.scale)) {
    return options;
  }
  return { ...options, axis: { ...options.axis, ticks: { ...ticks, format } } };
}
