import type { Color } from '#/color';
import type { Polarity } from '#/family';

import { colorDifference, contrastRatio, isOpaque, overlay } from '#/contrast';
import {
  contrastMinimum,
  distinctMinimum,
  type IntentRoleKind,
  stateLayer,
} from '#/roles';
import { type AuthoredScale, hasStep, orderedSteps, type Step } from '#/scale';

// `ring` is the step focus rings take.
export type IntentSteps = Readonly<Record<'ring' | IntentRoleKind, Step>>;

// The theme's colors around an intent: the surfaces, such as cards, that
// `subtle` has to show on, and the muted text that `text` can't match.
export type Surroundings = {
  mutedText?: Color | undefined;
  raised?: readonly Color[];
};

type AnyScale = AuthoredScale<string, string>;

type Foreground = { end: 50 | 950; ratio: number };

/**
`border` is fixed by mode; its pairs are decorative. `subtle` and accent text
start at `subtleStart` and `textStart` and move away from the page until they
pass.
*/
export const intentStepRules = {
  border: { dark: 800, light: 200 },
  subtleStart: { dark: 950, light: 50 },
  textStart: { dark: 400, light: 600 },
} as const satisfies Record<string, Record<Polarity, Step>>;

const { border: borderStep, subtleStart, textStart } = intentStepRules;

const textMinimum = contrastMinimum.text;

function byPolarity({ dark, light }: Record<Polarity, Step>): string {
  return `${light} in light, ${dark} in dark`;
}

// How pickIntentSteps chooses each role's step, in the words the token
// reference shows, so a change to the picker is reviewed beside its text.
export const intentStepRuleText: Readonly<Record<IntentRoleKind, string>> = {
  border: byPolarity(borderStep),
  fill: `The step nearest the scale's anchor whose foreground passes ${textMinimum}:1 and which passes ${contrastMinimum['non-text']}:1 on the page`,
  foreground: 'Step 50 or 950, whichever contrasts more with the fill',
  hover: `The fill's neighbor away from the foreground, else its other neighbor: the first that passes ${textMinimum}:1 with the foreground`,
  subtle: `From ${byPolarity(subtleStart)}, the first step that looks different from the page, cards and popovers`,
  text: `From ${byPolarity(textStart)}, the first step away from the page that passes ${textMinimum}:1 on the page and on subtle, pressed too; where that looks like muted text, the fill's step if it passes too and looks different, else the first step that does`,
};

/**
Picks each intent role's step for one scale on one page (note 0004). The
fill is the nearest step to the anchor whose text passes 4.5:1 and which
passes 3:1 against the page; ties go to the side with more page contrast.
Text on the fill is whichever end of the scale contrasts more.
*/
export function pickIntentSteps(
  scale: AnyScale,
  polarity: Polarity,
  page: Color,
  { mutedText, raised = [] }: Surroundings = {},
): IntentSteps | string {
  const present = orderedSteps.filter((step) => hasStep(scale.steps, step));
  const problem = inputProblem(scale, present, polarity, page);
  if (problem !== undefined) return problem;
  const fill = pickFill(scale, present, polarity, page);
  if (fill === undefined) return 'no step passes as a fill';
  const { end: foreground } = foregroundOf(scale, fill);
  const hover = pickHover(scale, present, fill, foreground);
  if (hover === undefined) return 'no step next to the fill passes as a hover';
  const subtle = pickSubtle(scale, present, polarity, [page, ...raised]);
  if (subtle === undefined) return 'no step passes as subtle';
  const readable = readableSteps(scale, present, polarity, [
    page,
    stepColor(scale, subtle),
  ]);
  const [ring] = readable;
  const text = pickText(scale, readable, fill, mutedText);
  if (ring === undefined || text === undefined) return 'no step passes as text';
  return {
    border: borderStep[polarity],
    fill,
    foreground,
    hover,
    ring,
    subtle,
    text,
  };
}

function awayFromPage(
  present: readonly Step[],
  polarity: Polarity,
  start: number,
): readonly Step[] {
  return polarity === 'light'
    ? present.slice(start)
    : present.slice(0, start + 1).toReversed();
}

function foregroundOf(scale: AnyScale, fill: Step): Foreground {
  const light = contrastRatio(stepColor(scale, fill), stepColor(scale, 50));
  const dark = contrastRatio(stepColor(scale, fill), stepColor(scale, 950));
  return light >= dark ? { end: 50, ratio: light } : { end: 950, ratio: dark };
}

// Contrast is undefined for translucent colors, and a missing start step
// would make the searches start from index -1.
function inputProblem(
  scale: AnyScale,
  present: readonly Step[],
  polarity: Polarity,
  page: Color,
): string | undefined {
  if (!isOpaque(page)) return 'the page color is translucent';
  const translucent = present.find((step) => !isOpaque(stepColor(scale, step)));
  if (translucent !== undefined) return `step ${translucent} is translucent`;
  const needed = [
    scale.anchor[polarity],
    textStart[polarity],
    subtleStart[polarity],
    borderStep[polarity],
    50,
    950,
  ] as const;
  const missing = needed.find((step) => !present.includes(step));
  return missing === undefined ? undefined : `scale has no step ${missing}`;
}

function pickFill(
  scale: AnyScale,
  present: readonly Step[],
  polarity: Polarity,
  page: Color,
): Step | undefined {
  const anchor = present.indexOf(scale.anchor[polarity]);
  const towardPage = polarity === 'light' ? 1 : -1;
  const byDistance = present.toSorted((a, b) => {
    const distance =
      Math.abs(present.indexOf(a) - anchor) -
      Math.abs(present.indexOf(b) - anchor);
    return distance === 0
      ? (present.indexOf(b) - present.indexOf(a)) * towardPage
      : distance;
  });
  return byDistance.find(
    (step) =>
      foregroundOf(scale, step).ratio >= contrastMinimum.text &&
      contrastRatio(stepColor(scale, step), page) >=
        contrastMinimum['non-text'],
  );
}

// Moves away from the text color, so the text's contrast holds or rises. Not
// held to 3:1 against the page: in dark mode that neighbor is usually the step
// the fill rule rejected, and the other one fails the text.
function pickHover(
  scale: AnyScale,
  present: readonly Step[],
  fill: Step,
  foreground: 50 | 950,
): Step | undefined {
  const index = present.indexOf(fill);
  const away = foreground === 50 ? 1 : -1;
  return [present[index + away], present[index - away]].find(
    (step) =>
      step !== undefined &&
      contrastRatio(stepColor(scale, step), stepColor(scale, foreground)) >=
        contrastMinimum.text,
  );
}

function pickSubtle(
  scale: AnyScale,
  present: readonly Step[],
  polarity: Polarity,
  surfaces: readonly Color[],
): Step | undefined {
  const start = present.indexOf(subtleStart[polarity]);
  return awayFromPage(present, polarity, start).find((step) =>
    surfaces.every(
      (surface) =>
        colorDifference(stepColor(scale, step), surface) >= distinctMinimum,
    ),
  );
}

// The first readable step, unless it looks like muted text: then the fill's if
// it's readable and looks different, else the first that is.
function pickText(
  scale: AnyScale,
  readable: readonly Step[],
  fill: Step,
  mutedText: Color | undefined,
): Step | undefined {
  const apart = readable.filter(
    (step) =>
      mutedText === undefined ||
      colorDifference(stepColor(scale, step), mutedText) >= distinctMinimum,
  );
  const [first] = apart;
  return first !== readable[0] && apart.includes(fill) ? fill : first;
}

function readableSteps(
  scale: AnyScale,
  present: readonly Step[],
  polarity: Polarity,
  surfaces: readonly Color[],
): readonly Step[] {
  const start = present.indexOf(textStart[polarity]);
  // Pressing tints the surface toward the text, so the text has to stay AA on
  // the pressed surface too.
  return awayFromPage(present, polarity, start).filter((step) => {
    const text = stepColor(scale, step);
    return surfaces.every(
      (surface) =>
        contrastRatio(text, surface) >= contrastMinimum.text &&
        contrastRatio(text, overlay(text, stateLayer.press, surface)) >=
          contrastMinimum.text,
    );
  });
}

function stepColor(scale: AnyScale, step: Step): Color {
  const color = scale.steps[step];
  if (color === undefined) throw new Error(`scale has no step ${step}`);
  return color;
}
