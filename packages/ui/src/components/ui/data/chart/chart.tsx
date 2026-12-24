import type { ChartPoint, ChartValue } from '@tanstack/charts';

import {
  Chart as ChartPrimitive,
  type ChartProps as ChartPrimitiveProps,
  type ChartTooltipBodyRenderContext,
} from '@tanstack/charts/react/tooltip';
import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useId,
} from 'react';

import { useStrings } from '#/components/strings-provider';
import { Alert, AlertTitle } from '#/components/ui/feedback/alert';
import { Skeleton } from '#/components/ui/feedback/skeleton';
import { cn } from '#/lib/cx';

import {
  axisText,
  axisValue,
  chartSeriesKeys,
  headingAxis,
  rowText,
} from './chart-core';
import {
  type ChartContainerOptions,
  ChartContext,
  useChart,
  useChartContainer,
  useChartPlot,
} from './use-chart';

export {
  chartBarStates,
  chartColor,
  type ChartConfig,
  chartSeriesStates,
} from './chart-core';
export {
  type ChartFormatOptions,
  type ChartFormatter,
  useChart,
  useChartFormatter,
} from './use-chart';

export type ChartContainerProps = ChartContainerOptions &
  Omit<
    ComponentProps<'figure'>,
    'aria-describedby' | 'aria-label' | 'aria-labelledby' | 'title'
  >;

export type ChartPlotLabels = {
  emptyLabel?: string | undefined;
  errorLabel?: string | undefined;
  // Shown when the legend hides every series.
  hiddenLabel?: string | undefined;
  loadingLabel?: string | undefined;
};

export type ChartPlotProps<
  TDatum,
  TXValue extends ChartValue,
  TYValue extends ChartValue,
> = {
  // Replaces the message or skeleton shown for the status.
  fallback?: ReactNode;
  status?: ChartPlotStatus | undefined;
} & ChartPlotLabels &
  Omit<
    ChartPrimitiveProps<TDatum, TXValue, TYValue>,
    'ariaDescription' | 'ariaLabel' | 'style'
  >;

export type ChartPlotStatus = 'empty' | 'error' | 'loading';

type ChartPlotEmptyProps = { id: string } & Pick<
  ChartPlotLabels,
  'emptyLabel' | 'hiddenLabel'
>;

type ChartPlotStateProps = {
  aspectRatio: number;
  className?: string;
  fallback?: ReactNode;
  height?: number | undefined;
  status: ChartPlotStatus;
  width?: number | undefined;
} & Pick<ChartPlotLabels, 'emptyLabel' | 'errorLabel' | 'loadingLabel'>;

type ChartPlotStateStyle = CSSProperties &
  Record<'--chart-aspect' | '--chart-height' | '--chart-width', string>;

export const chartStrings = {
  categoryLabel: 'Category',
  emptyLabel: 'No data',
  errorLabel: 'The chart couldn’t load',
  hiddenLabel: 'All series are hidden',
  legendLabel: 'Series',
  loadingLabel: 'Loading chart',
  seriesLabel: 'Series',
  tableLabel: 'View as table',
  valueLabel: 'Value',
};

declare global {
  interface OakossUiStrings {
    chart: typeof chartStrings;
  }
}

// The figure: its visible caption names and describes the chart, and its
// parts read the config and caption from context.
export function ChartContainer({
  children,
  className,
  ...props
}: ChartContainerProps) {
  const id = useId();
  const { figureProps, value } = useChartContainer(props);
  return (
    <ChartContext value={value}>
      <figure
        {...figureProps}
        aria-describedby={`${id}-description`}
        aria-labelledby={`${id}-title`}
        className={cn('flex flex-col gap-4', className)}
        data-slot="chart"
      >
        <figcaption className="grid gap-1" data-slot="chart-caption">
          <span
            className="text-sm font-medium"
            data-slot="chart-title"
            id={`${id}-title`}
          >
            {value.title}
          </span>
          <span
            className="text-sm text-muted-foreground"
            data-slot="chart-description"
            id={`${id}-description`}
          >
            {value.description}
          </span>
        </figcaption>
        {children}
      </figure>
    </ChartContext>
  );
}

// TanStack's chart, named and described by the container's caption.
export function ChartPlot<
  TDatum,
  TXValue extends ChartValue = ChartValue,
  TYValue extends ChartValue = ChartValue,
>({
  aspectRatio = 16 / 9,
  emptyLabel,
  errorLabel,
  fallback,
  loadingLabel,
  status,
  ...props
}: ChartPlotProps<TDatum, TXValue, TYValue>) {
  if (status) {
    return (
      <ChartPlotState
        aspectRatio={aspectRatio}
        className={cn(props.className)}
        emptyLabel={emptyLabel}
        errorLabel={errorLabel}
        fallback={fallback}
        height={props.height}
        loadingLabel={loadingLabel}
        status={status}
        width={props.width}
      />
    );
  }
  return (
    <ChartPlotSurface
      {...props}
      aspectRatio={aspectRatio}
      emptyLabel={emptyLabel}
    />
  );
}

// Speaks the focused points when the chart has no tooltip to.
function ChartPlotAnnouncement({
  announcement,
}: {
  announcement: null | string;
}) {
  if (announcement === null) return null;
  return (
    <div className="sr-only" role="status">
      {announcement}
    </div>
  );
}

function ChartPlotSurface<
  TDatum,
  TXValue extends ChartValue,
  TYValue extends ChartValue,
>({
  className,
  definition,
  emptyLabel,
  hiddenLabel,
  onFocusGroupChange,
  onRender,
  renderTooltipBody = defaultTooltipBody,
  ...props
}: Omit<
  ChartPlotProps<TDatum, TXValue, TYValue>,
  'errorLabel' | 'fallback' | 'loadingLabel' | 'status'
>) {
  const { description, title } = useChart();
  const { announcement, chartProps, id, isTooltipDismissed, surfaceRef } =
    useChartPlot({ definition, onFocusGroupChange, onRender });
  return (
    <div
      // With no points there's no marker, so the chart keeps its outline.
      className="relative not-has-data-[slot=chart-empty]:[&_svg]:outline-none"
      data-slot="chart-plot"
      data-tooltip-dismissed={isTooltipDismissed || undefined}
      ref={surfaceRef}
    >
      <ChartPrimitive
        {...props}
        {...chartProps}
        ariaDescription={description}
        ariaLabel={title}
        className={cn(
          'text-xs text-muted-foreground [--chart-focus-fill:var(--color-background)] [--chart-focus:var(--color-foreground)] [--ts-chart-1:var(--color-chart-1)] [--ts-chart-2:var(--color-chart-2)] [--ts-chart-3:var(--color-chart-3)] [--ts-chart-4:var(--color-chart-4)] [--ts-chart-5:var(--color-chart-5)] [--ts-chart-6:var(--color-muted-foreground)] forced-colors:[--chart-focus-fill:Canvas] forced-colors:[--chart-focus:CanvasText] in-data-tooltip-dismissed:[&_.ts-chart-tooltip]:hidden',
          className,
        )}
        renderTooltipBody={renderTooltipBody}
      />
      <ChartPlotEmpty
        emptyLabel={emptyLabel}
        hiddenLabel={hiddenLabel}
        id={id}
      />
      <ChartPlotAnnouncement announcement={announcement} />
    </div>
  );
}

function defaultTooltipBody<
  TDatum,
  TXValue extends ChartValue,
  TYValue extends ChartValue,
>(context: ChartTooltipBodyRenderContext<TDatum, TXValue, TYValue>) {
  return <ChartTooltipContent points={context.points} />;
}

const emptyText = 'text-center text-sm text-muted-foreground';

export type ChartIndicator = 'dashed' | 'dot' | 'line';

export type ChartTooltipContentProps<
  TDatum,
  TXValue extends ChartValue,
  TYValue extends ChartValue,
> = {
  className?: string;
  hideIndicator?: boolean;
  hideLabel?: boolean;
  indicator?: ChartIndicator;
  // Formats the heading: the value the focused points share, usually x.
  labelFormatter?: (
    value: TXValue | TYValue,
    points: readonly ChartPoint<TDatum, TXValue, TYValue>[],
  ) => ReactNode;
  points: readonly ChartPoint<TDatum, TXValue, TYValue>[];
  // Formats each row's value, along the axis the heading doesn't read, or y.
  valueFormatter?: (
    value: TXValue | TYValue,
    point: ChartPoint<TDatum, TXValue, TYValue>,
  ) => ReactNode;
};

type ChartTooltipItemProps = {
  hideIndicator: boolean;
  indicator: ChartIndicator;
  label: ReactNode;
  point: ChartPoint;
  value: ReactNode;
};

// Over the drawn axes when the plot has no points.
export function ChartPlotEmpty({
  emptyLabel,
  hiddenLabel,
  id,
}: ChartPlotEmptyProps) {
  const strings = useStrings('chart', chartStrings);
  const { config, hidden, scenes } = useChart();
  const scene = scenes.get(id);
  if (!scene || scene.points.length > 0) return null;
  const series = chartSeriesKeys(config);
  const isAllHidden =
    series.length > 0 && series.every((key) => hidden.has(key));
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 grid place-items-center p-4',
        emptyText,
      )}
      data-slot="chart-empty"
    >
      {isAllHidden
        ? (hiddenLabel ?? strings.hiddenLabel)
        : (emptyLabel ?? strings.emptyLabel)}
    </div>
  );
}

// Stands in for the plot at its size, so the layout holds when data comes.
export function ChartPlotState({
  aspectRatio,
  className,
  emptyLabel,
  errorLabel,
  fallback,
  height,
  loadingLabel,
  status,
  width,
}: ChartPlotStateProps) {
  const strings = useStrings('chart', chartStrings);
  // Sized as TanStack sizes the plot: full width, and the aspect ratio unless
  // a height is given.
  const style: ChartPlotStateStyle = {
    '--chart-aspect': String(aspectRatio),
    '--chart-height': height === undefined ? 'auto' : `${height}px`,
    '--chart-width': width === undefined ? '100%' : `${width}px`,
  };
  return (
    <div
      aria-busy={status === 'loading' || undefined}
      className={cn(
        'grid aspect-(--chart-aspect) h-(--chart-height) w-(--chart-width) place-items-center',
        className,
      )}
      data-slot="chart-plot"
      data-status={status}
      style={style}
    >
      {fallback ?? (
        <ChartPlotStateContent
          emptyLabel={emptyLabel ?? strings.emptyLabel}
          errorLabel={errorLabel ?? strings.errorLabel}
          loadingLabel={loadingLabel ?? strings.loadingLabel}
          status={status}
        />
      )}
    </div>
  );
}

export function ChartTooltipContent<
  TDatum,
  TXValue extends ChartValue = ChartValue,
  TYValue extends ChartValue = ChartValue,
>({
  className,
  hideIndicator = false,
  hideLabel = false,
  indicator = 'dot',
  labelFormatter,
  points,
  valueFormatter,
}: ChartTooltipContentProps<TDatum, TXValue, TYValue>) {
  const { format } = useChart();
  const labelNode = useTooltipLabel(points, hideLabel, labelFormatter);
  if (points.length === 0) return null;
  const heading = headingAxis(points);
  const valueAxis = heading === 'y' ? 'x' : 'y';
  const isLabelNested = points.length === 1 && indicator !== 'dot';

  return (
    <div
      className={cn(
        'grid min-w-32 items-start gap-1.5 rounded-lg border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-xl',
        className,
      )}
      data-slot="chart-tooltip"
    >
      {isLabelNested ? null : labelNode}
      <div className="grid gap-1.5">
        {points.map((point) => (
          <ChartTooltipItem
            hideIndicator={hideIndicator}
            indicator={indicator}
            key={point.key}
            label={isLabelNested ? labelNode : null}
            point={point}
            value={
              valueFormatter
                ? valueFormatter(axisValue(point, valueAxis), point)
                : rowText(point, heading, format)
            }
          />
        ))}
      </div>
    </div>
  );
}

function ChartPlotStateContent({
  emptyLabel,
  errorLabel,
  loadingLabel,
  status,
}: { status: ChartPlotStatus } & Required<
  Pick<ChartPlotLabels, 'emptyLabel' | 'errorLabel' | 'loadingLabel'>
>) {
  if (status === 'empty') return <p className={cn(emptyText)}>{emptyLabel}</p>;
  if (status === 'error') {
    return (
      <Alert className="max-w-sm" intent="destructive" role="alert">
        <AlertTitle>{errorLabel}</AlertTitle>
      </Alert>
    );
  }
  return (
    <>
      <Skeleton className="col-start-1 row-start-1 size-full" />
      <span className="sr-only">{loadingLabel}</span>
    </>
  );
}

function ChartTooltipIndicator({
  color,
  indicator,
  isLabelNested,
}: {
  color: string;
  indicator: ChartIndicator;
  isLabelNested: boolean;
}) {
  const style: CSSProperties & Record<'--indicator', string> = {
    '--indicator': color,
  };
  return (
    <span
      aria-hidden="true"
      className={cn(
        'shrink-0 rounded-xs border-(--indicator) bg-(--indicator) forced-color-adjust-none',
        {
          'my-0.5': isLabelNested && indicator === 'dashed',
          'size-2.5': indicator === 'dot',
          'w-0 border-[1.5px] border-dashed bg-transparent':
            indicator === 'dashed',
          'w-1': indicator === 'line',
        },
      )}
      data-slot="chart-tooltip-indicator"
      style={style}
    />
  );
}

function ChartTooltipItem({
  hideIndicator,
  indicator,
  label,
  point,
  value,
}: ChartTooltipItemProps) {
  const { config } = useChart();
  const key = String(point.group ?? point.markId);
  const item = config[key];
  const isLabelNested = label !== null;
  return (
    <div
      className={cn(
        'flex w-full flex-wrap items-stretch gap-2 [&>svg]:size-2.5 [&>svg]:text-muted-foreground',
        indicator === 'dot' && 'items-center',
      )}
      data-slot="chart-tooltip-item"
    >
      {item?.icon ? (
        <item.icon />
      ) : hideIndicator ? null : (
        <ChartTooltipIndicator
          color={point.color}
          indicator={indicator}
          isLabelNested={isLabelNested}
        />
      )}
      <div
        className={cn(
          'flex flex-1 justify-between gap-4 leading-none',
          isLabelNested ? 'items-end' : 'items-center',
        )}
      >
        <div className="grid gap-1.5">
          {label}
          <span className="text-muted-foreground">
            {item?.label ?? (point.groupLabel || key)}
          </span>
        </div>
        <span className="font-mono font-medium text-foreground tabular-nums">
          {value}
        </span>
      </div>
    </div>
  );
}

// A category named in the config heads the tooltip with its label.
function useTooltipLabel<
  TDatum,
  TXValue extends ChartValue,
  TYValue extends ChartValue,
>(
  points: readonly ChartPoint<TDatum, TXValue, TYValue>[],
  isHidden: boolean,
  labelFormatter: ChartTooltipContentProps<
    TDatum,
    TXValue,
    TYValue
  >['labelFormatter'],
): ReactNode {
  const { config, format } = useChart();
  const [first] = points;
  const axis = headingAxis(points);
  if (isHidden || !first || axis === undefined) return null;
  const category = axisValue(first, axis);
  const label = labelFormatter
    ? labelFormatter(category, points)
    : typeof category === 'string'
      ? (config[category]?.label ?? category)
      : axisText(first, axis, format);
  if (label === null || label === undefined) return null;
  return (
    <div className="font-medium" data-slot="chart-tooltip-label">
      {label}
    </div>
  );
}
