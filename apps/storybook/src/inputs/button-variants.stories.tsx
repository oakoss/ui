import {
  Button,
  type ButtonStyleProps,
} from '@oakoss/ui/components/ui/inputs/button';
import { expect } from 'storybook/test';

import { tokenColor } from '#/helpers/color';

import preview from '../../.storybook/preview';

const variants = [
  'solid',
  'soft',
  'outline',
  'ghost',
  'link',
] as const satisfies readonly ButtonStyleProps['variant'][];
const intents = [
  'primary',
  'neutral',
  'destructive',
  'success',
  'warning',
  'info',
] as const satisfies readonly ButtonStyleProps['intent'][];

function Matrix() {
  return (
    <div className="grid grid-cols-5 gap-3">
      {intents.flatMap((intent) =>
        variants.map((variant) => (
          <Button
            intent={intent}
            key={`${intent}-${variant}`}
            variant={variant}
          >
            {intent} {variant}
          </Button>
        )),
      )}
    </div>
  );
}

const meta = preview.meta({
  component: Matrix,
  title: 'Inputs/Button/Variants',
});

const stateNames = ['hovered', 'pressed'] as const;

function hasNoLayer(...styles: readonly { layer: number }[]) {
  return styles.every(({ layer }) => layer === 0);
}

// The settled style in exactly these React Aria states, which the hover: and
// pressed: variants match. Simulated pointer events don't reliably reach that
// state on CI, and the real pointer may have set one already, so every state
// is set explicitly and put back afterwards.
function inState(
  element: HTMLElement,
  states: readonly (typeof stateNames)[number][],
) {
  const saved = stateNames.map(
    (state) => [state, element.getAttribute(`data-${state}`)] as const,
  );
  for (const state of stateNames) {
    element.toggleAttribute(`data-${state}`, states.includes(state));
  }
  const style = settled(element);
  for (const [state, value] of saved) {
    if (value === null) element.removeAttribute(`data-${state}`);
    else element.setAttribute(`data-${state}`, value);
  }
  return style;
}

// Skip transitions so each read is the settled style.
function settled(element: HTMLElement) {
  for (const animation of element.getAnimations()) animation.finish();
  const style = getComputedStyle(element);
  return {
    background: style.backgroundColor,
    color: style.color,
    decoration: `${style.textDecorationLine} ${style.textDecorationThickness}`,
    // The layer's strength, the alpha of `linear-gradient(oklab(… / 0.08) …)`.
    layer: Math.round(
      Number(/\/ ([\d.]+)\)/u.exec(style.backgroundImage)?.[1] ?? 0) * 100,
    ),
  };
}

// Every look × intent, so axe checks each combination's contrast in light and
// dark (the test projects); the palette stories repeat it in other themes.
export const AllVariants = meta.story({
  play: async ({ canvas }) => {
    const buttons = canvas.getAllByRole('button');
    await expect(buttons).toHaveLength(variants.length * intents.length);
    // axe reports text the same color as its fill as incomplete, not failed.
    const invisible = buttons.filter((button) => {
      const { background, color } = settled(button);
      return button.dataset.variant === 'solid' && background === color;
    });
    await expect(invisible).toEqual([]);
    const wrongBorder = buttons.filter((button) => {
      const { intent, variant } = button.dataset;
      const role = intent === 'neutral' ? 'border' : `${intent}-border`;
      return (
        variant === 'outline' &&
        getComputedStyle(button).borderTopColor !==
          tokenColor(`--color-${role}`)
      );
    });
    await expect(wrongBorder).toEqual([]);
  },
  tags: ['dark'],
});

export const HoverAndPress = meta.story({
  play: async ({ canvas }) => {
    const unchanged: string[] = [];
    for (const button of canvas.getAllByRole('button')) {
      const rest = inState(button, []);
      const hover = inState(button, ['hovered']);
      const press = inState(button, ['hovered', 'pressed']);
      const { variant } = button.dataset;
      const isRight =
        variant === 'solid'
          ? hover.background !== rest.background &&
            press.background === hover.background &&
            hasNoLayer(rest, hover, press)
          : variant === 'link'
            ? rest.decoration === 'underline 1px' &&
              hover.decoration === 'underline 2px' &&
              hasNoLayer(rest, hover, press)
            : rest.layer === 0 &&
              hover.layer === 8 &&
              press.layer === 12 &&
              press.background === rest.background;
      if (!isRight) unchanged.push(button.textContent);
    }
    await expect(unchanged).toEqual([]);
  },
  tags: ['dark'],
});

// Touch and keyboard press without hovering.
export const PressWithoutHover = meta.story({
  play: async ({ canvas }) => {
    const unchanged: string[] = [];
    for (const button of canvas.getAllByRole('button')) {
      const rest = inState(button, []);
      const press = inState(button, ['pressed']);
      const { variant } = button.dataset;
      const isRight =
        variant === 'solid'
          ? press.background !== rest.background && hasNoLayer(press)
          : variant === 'link'
            ? press.decoration === 'underline 2px' && hasNoLayer(press)
            : press.layer === 12;
      if (!isRight) unchanged.push(button.textContent);
    }
    await expect(unchanged).toEqual([]);
  },
  tags: ['dark'],
});

// Recoloring through the variables also moves hover, neutral included.
export const CustomColors = meta.story({
  play: async ({ canvas }) => {
    const solids = canvas
      .getAllByRole('button')
      .filter((button) => button.dataset.variant === 'solid');
    const wrong: string[] = [];
    for (const button of solids) {
      button.style.setProperty('--btn-bg', 'var(--color-success)');
      button.style.setProperty('--btn-hover', 'var(--color-success-hover)');
      button.style.setProperty('--btn-fg', 'var(--color-success-foreground)');
      const { background } = inState(button, ['hovered']);
      if (background !== tokenColor('--color-success-hover')) {
        wrong.push(button.textContent);
      }
    }
    await expect(wrong).toEqual([]);
  },
});

async function inPalette(family: string, primary: string) {
  const root = document.documentElement;
  await expect(root).toHaveAttribute('data-family', family);
  await expect(root).toHaveAttribute('data-primary', primary);
}

export const StoneYellow = meta.story({
  globals: { family: 'stone', primary: 'yellow' },
  play: async (context) => {
    await inPalette('stone', 'yellow');
    await AllVariants.play(context);
  },
});

export const MauveBlue = meta.story({
  globals: { family: 'mauve', primary: 'blue' },
  play: async (context) => {
    await inPalette('mauve', 'blue');
    await AllVariants.play(context);
  },
});

export const RightToLeft = meta.story({
  globals: { locale: 'ar-EG' },
  play: async (context) => {
    const ltr = context.canvas
      .getAllByRole('button')
      .filter((button) => getComputedStyle(button).direction !== 'rtl');
    await expect(ltr).toEqual([]);
    await AllVariants.play(context);
  },
  tags: ['dark'],
});

// Windows High Contrast removes backgrounds, so every look needs a border; a
// transparent one is repainted in a system color.
export const ForcedColors = meta.story({
  // In High Contrast the user's system colors set contrast, and axe's rule
  // misreads the forced colors.
  parameters: {
    a11y: { config: { rules: [{ enabled: false, id: 'color-contrast' }] } },
  },
  play: async ({ canvas }) => {
    await expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    const borderless = canvas.getAllByRole('button').filter((button) => {
      const style = getComputedStyle(button);
      return (
        style.borderTopWidth !== '1px' ||
        style.borderTopColor === 'rgba(0, 0, 0, 0)'
      );
    });
    await expect(borderless).toEqual([]);
  },
  tags: ['forced-colors'],
});
