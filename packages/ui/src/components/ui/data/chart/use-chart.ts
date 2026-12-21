import type {
  ChartPoint,
  ChartRenderContext,
  ChartScene,
  ChartValue,
  DomChartDefinition,
} from '@tanstack/charts';

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useDateFormatter, useNumberFormatter } from 'react-aria';

import { defined } from '#/lib/cx';

import {
  chartColor,
  type ChartConfig,
  type ChartHighlighter,
  chartTooltipText,
  createChartHighlighter,
  withChartDefaults,
} from './chart-core';

export type ChartContextValue = {
  config: ChartConfig;
  description: string;
  // Formats the tooltip and table from the container's options.
  format: ChartFormatter;
  hidden: ReadonlySet<string>;
  highlighter: ChartHighlighter;
  // Each plot's last drawn scene, by plot id, in the order they first drew.
  scenes: ReadonlyMap<string, ChartScene>;
  setHidden: (hidden: ReadonlySet<string>) => void;
  setScene: (id: string, scene: ChartScene | null) => void;
  // `format` with as many decimals as a tick needs.
  tickFormat: ChartFormatter;
  title: string;
};

export const ChartContext = createContext<ChartContextValue | null>(null);

export type ChartFormatOptions = {
  date?: Intl.DateTimeFormatOptions;
  number?: Intl.NumberFormatOptions;
};

export type ChartFormatter = (value: ChartValue) => string;

export function useChart() {
  const context = use(ChartContext);
  if (!context) {
    throw new Error('Chart parts must be used within a ChartContainer');
  }
  return context;
}

const defaultNumber: Intl.NumberFormatOptions = {};
const defaultDate: Intl.DateTimeFormatOptions = {
  dateStyle: 'medium',
  timeZone: 'UTC',
};

export type ChartContainerOptions = {
  config: ChartConfig;
  description: string;
  // Number and date options for the ticks, tooltip and table.
  format?: ChartFormatOptions;
  title: string;
} & ChartHiddenSeriesOptions;

// The hidden series: the container holds them, starting from
// `defaultHiddenSeries`, unless `hiddenSeries` and `onHiddenSeriesChange`
// control them together.
export type ChartHiddenSeriesOptions =
  | {
      defaultHiddenSeries?: ChartSeriesKeys;
      hiddenSeries?: never;
      onHiddenSeriesChange?: (hidden: Set<string>) => void;
    }
  | {
      defaultHiddenSeries?: never;
      hiddenSeries: ChartSeriesKeys;
      onHiddenSeriesChange: (hidden: Set<string>) => void;
    };

// Not a plain string, which would iterate as its characters.
export type ChartSeriesKeys = ReadonlySet<string> | readonly string[];

type ChartPlotOptions<
  TDatum,
  TXValue extends ChartValue,
  TYValue extends ChartValue,
> = {
  definition: DomChartDefinition<TDatum, TXValue, TYValue>;
  onFocusGroupChange?:
    | ((points: readonly ChartPoint<TDatum, TXValue, TYValue>[]) => void)
    | undefined;
  onRender?:
    | ((context: ChartRenderContext<TDatum, TXValue, TYValue>) => void)
    | undefined;
};

export function useChartContainer<TProps extends ChartContainerOptions>({
  config,
  defaultHiddenSeries,
  description,
  format: formatOptions,
  hiddenSeries,
  onHiddenSeriesChange,
  title,
  ...figureProps
}: TProps) {
  const highlighter = useMemo(() => createChartHighlighter(), []);
  const format = useChartFormatter(formatOptions);
  const tickFormat = useChartFormatter({
    ...formatOptions,
    number: withTickPrecision(formatOptions?.number),
  });
  const [hidden, setHidden] = useHiddenSeries({
    defaultHiddenSeries,
    hiddenSeries,
    onHiddenSeriesChange,
  });
  const [scenes, setScene] = useScenes();
  const value = useMemo<ChartContextValue>(
    () => ({
      config,
      description,
      format,
      hidden,
      highlighter,
      scenes,
      setHidden,
      setScene,
      tickFormat,
      title,
    }),
    [
      config,
      description,
      format,
      hidden,
      highlighter,
      scenes,
      setHidden,
      setScene,
      tickFormat,
      title,
    ],
  );
  return { figureProps, value };
}

// Formats a chart value in the app's locale. Dates format in UTC, matching
// TanStack's UTC time scales. The function changes only with the locale or
// the options' values, so options can be written inline.
export function useChartFormatter(
  options: ChartFormatOptions = {},
): ChartFormatter {
  const number = options.number ?? defaultNumber;
  const date = options.date ?? defaultDate;
  const numberFormatter = useNumberFormatter(
    useStableValue(defined(number), optionsKey),
  );
  const dateFormatter = useDateFormatter(
    useStableValue(defined(date), optionsKey),
  );
  return useCallback(
    (value: ChartValue) => {
      if (typeof value === 'number') return numberFormatter.format(value);
      if (value instanceof Date) return dateFormatter.format(value);
      return value;
    },
    [dateFormatter, numberFormatter],
  );
}

// ChartPlot's wiring: the definition with the container's defaults, the scene
// the container's table and empty state read, and the announcement a chart
// without a tooltip makes.
export function useChartPlot<
  TDatum,
  TXValue extends ChartValue,
  TYValue extends ChartValue,
>({
  definition,
  onFocusGroupChange,
  onRender,
}: ChartPlotOptions<TDatum, TXValue, TYValue>) {
  const { setScene } = useChart();
  const id = useId();
  const { describe, plotted } = usePlotted(definition);
  const isTooltip =
    definition.tooltip !== undefined && definition.tooltip !== false;
  const [announcement, setAnnouncement] = useState('');
  const [isTooltipDismissed, setIsTooltipDismissed] = useState(false);
  const surfaceRef = useEscapeDismiss(setIsTooltipDismissed);
  useEffect(() => () => setScene(id, null), [id, setScene]);

  return {
    announcement: isTooltip ? null : announcement,
    chartProps: {
      definition: plotted,
      onFocusGroupChange: (
        points: readonly ChartPoint<TDatum, TXValue, TYValue>[],
      ) => {
        setIsTooltipDismissed(false);
        if (!isTooltip) setAnnouncement(announce(describe(points)));
        onFocusGroupChange?.(points);
      },
      onRender: (context: ChartRenderContext<TDatum, TXValue, TYValue>) => {
        setScene(id, context.scene);
        onRender?.(context);
      },
    },
    id,
    isTooltipDismissed,
    surfaceRef,
  };
}

// The first value seen with this key, kept while the key holds, so a value
// rebuilt on every render keeps its identity for the memos that use it.
export function useStableValue<T>(value: T, toKey: (value: T) => string): T {
  const key = toKey(value);
  const [stable, setStable] = useState({ key, value });
  if (stable.key !== key) setStable({ key, value });
  return stable.key === key ? stable.value : value;
}

// Ticks keep every decimal their values have, since Intl's default of three
// would print an axis from 0.00001 to 0.00003 as a row of zeros. Options that
// cap the digits themselves are kept.
export function withTickPrecision(
  options: Intl.NumberFormatOptions = {},
): Intl.NumberFormatOptions {
  if (
    options.maximumFractionDigits !== undefined ||
    options.maximumSignificantDigits !== undefined
  ) {
    return options;
  }
  return { ...options, maximumFractionDigits: 20 };
}

function announce({ rows, title }: ReturnType<typeof chartTooltipText>) {
  return [title, ...rows.map(({ label, value }) => `${label}: ${value}`)]
    .filter(Boolean)
    .join('\n');
}

// Intl options hold only strings, numbers and booleans, so JSON keys them.
function optionsKey(
  options: Intl.DateTimeFormatOptions | Intl.NumberFormatOptions,
): string {
  return JSON.stringify(options);
}

// Code-unit order, not the locale's, so two strings a collator ranks equal
// can't reorder the key.
function setKey(members: ReadonlySet<string>): string {
  return JSON.stringify(
    [...members].toSorted((a, b) => Number(a > b) - Number(a < b)),
  );
}

// TanStack's Escape closes only a pinned tooltip (TanStack/charts#189), so
// Escape on the chart hides an open one until focus moves.
function useEscapeDismiss(setIsDismissed: (isDismissed: boolean) => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setIsDismissed(true);
      }
    };
    element?.addEventListener('keydown', dismiss);
    return () => element?.removeEventListener('keydown', dismiss);
  }, [setIsDismissed]);
  return ref;
}

function useHiddenSeries({
  defaultHiddenSeries,
  hiddenSeries,
  onHiddenSeriesChange,
}: {
  defaultHiddenSeries?: ChartSeriesKeys | undefined;
  hiddenSeries?: ChartSeriesKeys | undefined;
  onHiddenSeriesChange?: ((hidden: Set<string>) => void) | undefined;
}) {
  const [own, setOwn] = useState(() => new Set(defaultHiddenSeries));
  const hidden = useStableSet(hiddenSeries ?? own);
  const setHidden = useCallback(
    (next: ReadonlySet<string>) => {
      if (hiddenSeries === undefined) setOwn(new Set(next));
      onHiddenSeriesChange?.(new Set(next));
    },
    [hiddenSeries, onHiddenSeriesChange],
  );
  return [hidden, setHidden] as const;
}

function usePlotted<
  TDatum,
  TXValue extends ChartValue,
  TYValue extends ChartValue,
>(definition: DomChartDefinition<TDatum, TXValue, TYValue>) {
  const { config, format, hidden, highlighter, tickFormat } = useChart();
  const describe = useCallback(
    (points: readonly ChartPoint[]) => chartTooltipText(points, config, format),
    [config, format],
  );
  const color = useMemo(() => chartColor(config, hidden), [config, hidden]);
  const plotted = useMemo(
    () =>
      withChartDefaults(definition, {
        color,
        content: describe,
        control: highlighter.control,
        tickFormat,
      }),
    [color, definition, describe, highlighter, tickFormat],
  );
  return { describe, plotted };
}

function useScenes() {
  const [scenes, setScenes] = useState<ReadonlyMap<string, ChartScene>>(
    () => new Map(),
  );
  const setScene = useCallback((id: string, scene: ChartScene | null) => {
    setScenes((current) => {
      if ((current.get(id) ?? null) === scene) return current;
      const next = new Map(current);
      if (scene) next.set(id, scene);
      else next.delete(id);
      return next;
    });
  }, []);
  return [scenes, setScene] as const;
}

// The same set while its members don't change, so plots rebuild their
// definitions only when the hidden series do.
function useStableSet(values: ChartSeriesKeys): ReadonlySet<string> {
  return useStableValue(new Set(values), setKey);
}
