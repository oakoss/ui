import {
  type ChartColorOptions,
  type ChartControl,
  type ChartPoint,
  type ChartPositionScaleOptions,
  type ChartValue,
  type ConfiguredScaleLike,
  defaultChartTheme,
  type DomChartDefinition,
} from '@tanstack/charts';
import { scaleBand } from '@tanstack/charts/scales/band';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { tooltip } from '@tanstack/charts/tooltip';
import { createElement } from 'react';
import { describe, expect, test } from 'vitest';

import {
  axisText,
  categoryText,
  chartColor,
  chartFocusRing,
  chartSeriesKeys,
  chartTableModel,
  chartTooltipText,
  configText,
  headingAxis,
  rowText,
  withChartDefaults,
} from './chart-core';

const control: ChartControl = { id: 'test', resolve: () => ({}) };

const color: ChartColorOptions = { domain: ['desktop'] };

function content() {
  return { rows: [] };
}

function tickFormat(value: number) {
  return `#${value}`;
}

const defaults = { color, content, control, tickFormat };

function formatOf(scale: ChartPositionScaleOptions | null | undefined) {
  const own = ticks(scale);
  return own === undefined || own === false ? undefined : own.format;
}

// A D3 time scale's shape: a function whose domain holds dates.
function scaleTime(): ConfiguredScaleLike<Date> {
  const scale: ConfiguredScaleLike<Date> = Object.assign(() => 0, {
    copy: () => scale,
    domain: () => [new Date(0), new Date(1)],
    range: () => scale,
  });
  return scale;
}

function ticks(scale: ChartPositionScaleOptions | null | undefined) {
  const axis = scale?.axis;
  return axis === undefined || axis === false ? undefined : axis.ticks;
}

function withDefaults(
  definition: {
    color?: ChartColorOptions;
    scales?: Record<string, ChartPositionScaleOptions>;
  } & Partial<Pick<DomChartDefinition, 'focusRing' | 'tooltip'>>,
) {
  const result = withChartDefaults(
    { marks: [], scales: {}, ...definition },
    defaults,
  );
  if ('chart' in result) throw new Error('Expected a static definition');
  return result;
}

const config = {
  desktop: { color: 'red', label: 'Desktop' },
  mobile: { color: 'blue', label: 'Mobile' },
  other: { label: 'Other' },
};

function point(fields: Partial<ChartPoint>): ChartPoint {
  return {
    color: 'red',
    datum: {},
    datumIndex: 0,
    group: null,
    groupLabel: '',
    key: 'k',
    markId: 'mark',
    x: 0,
    xValue: 0,
    y: 0,
    yValue: 0,
    ...fields,
  };
}

function seriesPoint(fields: Partial<ChartPoint>): ChartPoint {
  return point({ groupLabel: 'series', ...fields });
}

const format = String;

function dateAsD(value: ChartValue) {
  return value instanceof Date ? 'D' : String(value);
}

function responsiveWithDefaults() {
  const result = withChartDefaults(
    {
      chart: () => ({ marks: [], scales: { y: { scale: scaleLinear } } }),
      tooltip,
    },
    defaults,
  );
  if (!('chart' in result)) throw new Error('Expected a responsive definition');
  const spec = result.chart({
    defaultTheme: defaultChartTheme,
    height: 100,
    width: 100,
  });
  return { controls: result.controls, spec };
}

describe('withChartDefaults', () => {
  test('a bare tooltip gets the spoken content, and the ring its default', () => {
    const result = withDefaults({ tooltip });
    expect(result.tooltip).toEqual({ content, use: tooltip });
    expect(result.focusRing).toBe(chartFocusRing);
    expect(result.controls).toEqual([control]);
  });

  test("a tooltip's own text options and a set ring are kept as given", () => {
    for (const options of [
      { format: () => 'f' },
      { formatGroup: () => 'g' },
      { content: () => ({ rows: [] }) },
      { items: [{ channel: 'y' as const }] },
    ]) {
      const own = { ...options, use: tooltip };
      expect(withDefaults({ tooltip: own }).tooltip).toBe(own);
    }
    expect(withDefaults({ focusRing: false }).focusRing).toBe(false);
  });

  test('a tooltip with options but no text gets the spoken content', () => {
    expect(
      withDefaults({ tooltip: { sticky: true, use: tooltip } }).tooltip,
    ).toEqual({ content, sticky: true, use: tooltip });
  });

  test('no tooltip stays none', () => {
    expect(withDefaults({ tooltip: false }).tooltip).toBe(false);
    expect(withDefaults({}).tooltip).toBeUndefined();
  });

  test("the legend's color fills only a definition without its own", () => {
    expect(withDefaults({}).color).toBe(color);
    const own: ChartColorOptions = { domain: ['mobile'] };
    expect(withDefaults({ color: own }).color).toBe(own);
  });

  test('numeric axes without a format get the locale format', () => {
    const { scales } = withDefaults({
      scales: {
        instance: { scale: scaleLinear().domain([0, 10]) },
        x: { scale: scaleBand },
        y: { axis: { label: 'Visitors' }, scale: scaleLinear },
      },
    });
    expect(formatOf(scales.y)).toBe(tickFormat);
    expect(scales.y?.axis).toMatchObject({ label: 'Visitors' });
    expect(formatOf(scales.instance)).toBe(tickFormat);
    expect(ticks(scales.x)).toBeUndefined();
  });

  test("time axes, hidden axes and an axis's own format are left alone", () => {
    const { scales } = withDefaults({
      scales: {
        hidden: { axis: false, scale: scaleLinear },
        noTicks: { axis: { ticks: false }, scale: scaleLinear },
        own: { axis: { ticks: { format: String } }, scale: scaleLinear },
        time: { scale: scaleTime },
        timeInstance: { scale: scaleTime() },
      },
    });
    expect(scales.hidden?.axis).toBe(false);
    expect(ticks(scales.noTicks)).toBe(false);
    expect(formatOf(scales.own)).toBe(String);
    expect(ticks(scales.time)).toBeUndefined();
    expect(ticks(scales.timeInstance)).toBeUndefined();
  });

  test('a responsive definition gets the defaults in each spec it builds', () => {
    const { controls, spec } = responsiveWithDefaults();
    expect(spec.color).toBe(color);
    expect(formatOf(spec.scales.y)).toBe(tickFormat);
    expect(controls).toEqual([control]);
  });
});

describe('chartColor', () => {
  test('a config entry with a color is a series, in config order', () => {
    expect(chartSeriesKeys(config)).toEqual(['desktop', 'mobile']);
    expect(chartColor(config)).toMatchObject({
      domain: ['desktop', 'mobile'],
      range: ['red', 'blue'],
    });
  });

  test('the hidden series fail the legend visibility test', () => {
    const legend = chartColor(config, ['mobile'])?.legend;
    expect(legend?.seriesVisible?.('desktop')).toBe(true);
    expect(legend?.seriesVisible?.('mobile')).toBe(false);
  });

  test('a config without series sets no color scale', () => {
    expect(chartColor({ other: { label: 'Other' } })).toBeUndefined();
  });
});

describe('chartTableModel', () => {
  test('points with series pivot to a row per category and a column per series', () => {
    const model = chartTableModel([
      point({ group: 'desktop', xValue: 'Jan', yValue: 1 }),
      point({ group: 'mobile', xValue: 'Jan', yValue: 2 }),
      point({ group: 'desktop', xValue: 'Feb', yValue: 3 }),
    ]);
    expect(model).toMatchObject({
      axis: 'x',
      kind: 'series',
      rows: [{ category: { xValue: 'Jan' } }, { category: { xValue: 'Feb' } }],
      series: ['desktop', 'mobile'],
    });
    expect(model).toHaveProperty('rows.1.cells.size', 1);
  });

  test('categories match dates by time', () => {
    const model = chartTableModel([
      point({ group: 'a', xValue: new Date(0) }),
      point({ group: 'b', xValue: new Date(0) }),
    ]);
    expect(model).toHaveProperty('rows.length', 1);
  });

  test('bars measured along x run their categories along y', () => {
    const model = chartTableModel([
      point({ group: 'a', xInterval: 'difference', yValue: 'Jan' }),
    ]);
    expect(model.axis).toBe('y');
  });

  test('a point without a series gives a row per point', () => {
    const points = [point({ xValue: 'chrome' }), point({ xValue: 'safari' })];
    expect(chartTableModel(points)).toEqual({
      axis: 'x',
      hasSeries: false,
      kind: 'points',
      points,
    });
  });

  test('two values for one series and category give a row per point, keeping both', () => {
    const points = [
      point({ group: 'a', markId: 'bar', xValue: 'Jan', yValue: 10 }),
      point({ group: 'a', markId: 'line', xValue: 'Jan', yValue: 20 }),
    ];
    expect(chartTableModel(points)).toEqual({
      axis: 'x',
      hasSeries: true,
      kind: 'points',
      points,
    });
  });
});

describe('chartTooltipText', () => {
  test('points sharing x head with x, and sharing y with y', () => {
    expect(
      headingAxis([
        seriesPoint({ xValue: 'Jan', yValue: 1 }),
        seriesPoint({ xValue: 'Jan', yValue: 2 }),
      ]),
    ).toBe('x');
    expect(
      headingAxis([
        seriesPoint({ xValue: 1, yValue: 'Jan' }),
        seriesPoint({ xValue: 2, yValue: 'Jan' }),
      ]),
    ).toBe('y');
  });

  test('shared dates compare by time', () => {
    const first = seriesPoint({ xValue: 1, yValue: new Date(0) });
    const second = seriesPoint({ xValue: 2, yValue: new Date(0) });
    expect(headingAxis([first, second])).toBe('y');
    const day = new Date(0);
    const range = seriesPoint({
      x1Value: day,
      x2Value: new Date(0),
      xInterval: 'range',
      xValue: day,
    });
    expect(axisText(range, 'x', dateAsD)).toBe('D');
  });

  test('a group sharing neither axis has no heading, and rows show both', () => {
    const first = seriesPoint({ xValue: 10, yValue: 20 });
    const second = seriesPoint({ xValue: 30, yValue: 40 });
    expect(headingAxis([first, second])).toBeUndefined();
    expect(rowText(second, undefined, format)).toBe('30 · 40');
  });

  test('a lone horizontal bar heads with y; a lone rect or line point with x', () => {
    expect(headingAxis([seriesPoint({ xInterval: 'difference' })])).toBe('y');
    expect(
      headingAxis([seriesPoint({ xInterval: 'range', yInterval: 'range' })]),
    ).toBe('x');
    expect(headingAxis([seriesPoint({})])).toBe('x');
  });

  test('a baseline interval reports its length', () => {
    expect(
      axisText(
        seriesPoint({
          y1Value: 40,
          y2Value: 100,
          yInterval: 'difference',
          yValue: 100,
        }),
        'y',
        format,
      ),
    ).toBe('60');
  });

  test('spoken text heads with the shared value and labels rows from the config', () => {
    const config = { desktop: { label: 'Desktop' }, jan: { label: 'January' } };
    expect(
      chartTooltipText(
        [
          seriesPoint({ group: 'desktop', xValue: 'jan', yValue: 186 }),
          seriesPoint({
            group: 'mobile',
            groupLabel: 'mobile',
            xValue: 'jan',
            yValue: 80,
          }),
        ],
        config,
        format,
      ),
    ).toEqual({
      rows: [
        { label: 'Desktop', value: '186' },
        { label: 'mobile', value: '80' },
      ],
      title: 'January',
    });
    expect(chartTooltipText([], config, format)).toEqual({ rows: [] });
  });

  test('a category reads as its config label, or its formatted value', () => {
    const config = { jan: { label: 'January' } };
    expect(
      categoryText(seriesPoint({ xValue: 'jan' }), 'x', config, format),
    ).toBe('January');
    expect(
      categoryText(seriesPoint({ xValue: 'feb' }), 'x', config, format),
    ).toBe('feb');
    const dated = seriesPoint({ xValue: new Date(0) });
    expect(categoryText(dated, 'x', config, dateAsD)).toBe('D');
    expect(
      categoryText(
        seriesPoint({ xValue: 4, yValue: 'jan' }),
        'y',
        config,
        format,
      ),
    ).toBe('January');
  });

  test('a config label that is not text gives way to the fallback', () => {
    expect(
      configText({ a: { label: createElement('b') } }, 'a', 'fallback'),
    ).toBe('fallback');
    expect(configText({ a: { label: 'A' } }, 'a', 'fallback')).toBe('A');
  });

  test('a range reports both ends, and a point range its value', () => {
    expect(
      axisText(
        seriesPoint({ x1Value: 10, x2Value: 20, xInterval: 'range' }),
        'x',
        format,
      ),
    ).toBe('10–20');
    expect(
      axisText(
        seriesPoint({ x1Value: 5, x2Value: 5, xInterval: 'range', xValue: 5 }),
        'x',
        format,
      ),
    ).toBe('5');
  });
});
