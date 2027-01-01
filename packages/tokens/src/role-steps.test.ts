import { describe, expect, it } from 'vitest';

import { type Color, oklch } from '#/color';
import { contrastRatio } from '#/contrast';
import { tailwindScales } from '#/families/tailwind-scales';
import {
  intentStepRules,
  intentStepRuleText,
  pickIntentSteps,
} from '#/role-steps';
import { contrastMinimum } from '#/roles';
import {
  authored,
  type AuthoredScale,
  type CoreStep,
  type Step,
  steps,
} from '#/scale';

const white = oklch(100, 0, null);
const darkPage = tailwindScales.zinc.steps[950];
const ramp = (step: CoreStep) => oklch(98 - step / 10, 0, null);

function grayScale(lightnessOf: (step: CoreStep) => Color, anchor: Step = 500) {
  const entries = steps.map((step) => [step, lightnessOf(step)] as const);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- fromEntries loses the step keys
  const scaleSteps = Object.fromEntries(entries) as AuthoredScale['steps'];
  return authored({ dark: anchor, light: anchor }, scaleSteps);
}

function tieScale(tied: number, anchor: number) {
  const lightness: Partial<Record<CoreStep, number>> = {
    400: tied,
    500: anchor,
    600: tied,
  };
  return grayScale((step) =>
    lightness[step] === undefined
      ? ramp(step)
      : oklch(lightness[step], 0, null),
  );
}

describe('contrastRatio', () => {
  it('measures WCAG contrast', () => {
    expect(contrastRatio(white, oklch(0, 0, null))).toBe(21);
  });

  it.each([
    [oklch(100, 0, null, 0.1), white],
    [white, oklch(100, 0, null, 0.1)],
  ])('refuses translucent colors', (a, b) => {
    expect(() => contrastRatio(a, b)).toThrow('contrast needs opaque colors');
  });

  it('refuses invalid colors', () => {
    expect(() => contrastRatio(oklch(Number('NaN'), 0, null), white)).toThrow(
      'contrast of an invalid color',
    );
  });
});

describe('pickIntentSteps', () => {
  it.each([
    ['zinc', 'light', white, [900, 50, 950, 100, 200, 600]],
    ['zinc', 'dark', darkPage, [200, 950, 100, 900, 800, 400]],
    // blue-600 passes on the page but not once pressing tints it.
    ['blue', 'light', white, [700, 50, 800, 50, 200, 700]],
    ['blue', 'dark', darkPage, [600, 50, 700, 950, 800, 400]],
    ['amber', 'light', white, [700, 50, 800, 50, 200, 800]],
    ['amber', 'dark', darkPage, [700, 50, 800, 950, 800, 400]],
    // red-600 passes on the page but not on the subtle 50 step.
    ['red', 'light', white, [700, 50, 800, 50, 200, 700]],
  ] as const)('picks %s steps in %s mode', (hue, polarity, page, expected) => {
    const [fill, foreground, hover, subtle, border, text] = expected;
    expect(pickIntentSteps(tailwindScales[hue], polarity, page)).toEqual({
      border,
      fill,
      foreground,
      hover,
      ring: text,
      subtle,
      text,
    });
  });

  // zinc-600 is the muted text, so text takes the fill's zinc-900.
  it('keeps text apart from muted text, and the ring as it was', () => {
    const mutedText = tailwindScales.zinc.steps[600];
    expect(
      pickIntentSteps(tailwindScales.zinc, 'light', white, { mutedText }),
    ).toMatchObject({ fill: 900, ring: 600, text: 900 });
  });

  // A fill only has to pass 3:1 on the page, so a middling one can't be text.
  it.each([
    ['dark', darkPage, 400, { fill: 500, ring: 400, text: 300 }],
    ['light', white, 600, { fill: 500, ring: 600, text: 700 }],
  ] as const)(
    'passes over a %s fill that fails as text',
    (polarity, page, muted, expected) => {
      const { steps: zincSteps } = tailwindScales.zinc;
      const scale = authored({ dark: 500, light: 500 }, zincSteps);
      const mutedText = zincSteps[muted];
      expect(
        pickIntentSteps(scale, polarity, page, { mutedText }),
      ).toMatchObject(expected);
    },
  );

  // Dark cards and popovers are zinc-900, where that step would vanish.
  it('keeps subtle apart from raised surfaces too', () => {
    const raised = [tailwindScales.zinc.steps[900]];
    expect(
      pickIntentSteps(tailwindScales.zinc, 'dark', darkPage, { raised }),
    ).toMatchObject({ subtle: 800, text: 400 });
  });

  it('falls back to the other neighbor for hover at the end of the scale', () => {
    expect(pickIntentSteps(grayScale(ramp, 950), 'light', white)).toMatchObject(
      { fill: 950, hover: 900 },
    );
  });
});

describe('pickIntentSteps: errors', () => {
  it.each([
    ['a fill', grayScale(() => oklch(60, 0, null)), white],
    ['text', tailwindScales.blue, white],
  ] as const)(
    'reports a scale with no step that passes as %s',
    (kind, scale, page) => {
      expect(pickIntentSteps(scale, 'dark', page)).toBe(
        `no step passes as ${kind}`,
      );
    },
  );

  it.each([
    [
      'the page',
      tailwindScales.blue,
      oklch(100, 0, null, 0.5),
      'the page color is translucent',
    ],
    [
      'a step',
      {
        ...tailwindScales.blue,
        steps: { ...tailwindScales.blue.steps, 300: oklch(80, 0.1, 250, 0.5) },
      },
      white,
      'step 300 is translucent',
    ],
  ] as const)('reports %s that is translucent', (_, scale, page, error) => {
    expect(pickIntentSteps(scale, 'light', page)).toBe(error);
  });

  it('reports a scale with no step that shows on every surface', () => {
    const raised = steps.map((step) => tailwindScales.zinc.steps[step]);
    expect(
      pickIntentSteps(tailwindScales.zinc, 'light', white, { raised }),
    ).toBe('no step passes as subtle');
  });

  it('reports a scale whose every readable step looks like muted text', () => {
    const scale = grayScale((step) =>
      oklch(Math.max(30, 98 - step / 8), 0, null),
    );
    const mutedText = oklch(30, 0, null);
    expect(pickIntentSteps(scale, 'light', white, { mutedText })).toBe(
      'no step passes as text',
    );
  });

  it('reports a start step the scale lacks', () => {
    const anchor = { dark: 800, light: 25 } as const;
    expect(
      pickIntentSteps({ ...tailwindScales.blue, anchor }, 'light', white),
    ).toBe('scale has no step 25');
  });
});

describe('pickIntentSteps: ties', () => {
  // 400 and 600 both pass and sit one step from the anchor, 500, which fails.
  it.each([
    ['light', white, 25, 95, 600],
    ['dark', oklch(10, 0, null), 70, 12, 400],
  ] as const)(
    'breaks a %s-mode tie toward more page contrast',
    (polarity, page, tied, anchor, fill) => {
      const tie = tieScale(tied, anchor);
      expect(pickIntentSteps(tie, polarity, page)).toMatchObject({ fill });
    },
  );
});

describe('intentStepRuleText', () => {
  it('states the steps the picker uses for each fixed role', () => {
    const { border, subtleStart, textStart } = intentStepRules;
    expect(intentStepRuleText.border).toBe(
      `${border.light} in light, ${border.dark} in dark`,
    );
    expect(intentStepRuleText.subtle).toContain(
      `From ${subtleStart.light} in light, ${subtleStart.dark} in dark,`,
    );
    expect(intentStepRuleText.text).toContain(
      `From ${textStart.light} in light, ${textStart.dark} in dark,`,
    );
  });

  it('states the contrast minimums the picker checks', () => {
    const text = `${contrastMinimum.text}:1`;
    for (const kind of ['fill', 'hover', 'text'] as const) {
      expect(intentStepRuleText[kind]).toContain(text);
    }
    expect(intentStepRuleText.fill).toContain(
      `${contrastMinimum['non-text']}:1`,
    );
  });
});
