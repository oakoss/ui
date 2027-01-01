import '../src/styles/app.css';

import { axes, families, primaryHues } from '@oakoss/tokens';
import {
  type IconProps,
  type IconResolver,
  IconResolverContext,
} from '@oakoss/ui/components/icon-placeholder';
import addonA11y from '@storybook/addon-a11y';
import addonDocs from '@storybook/addon-docs';
import {
  DocsContainer,
  type DocsContainerProps,
} from '@storybook/addon-docs/blocks';
import { type Decorator, definePreview } from '@storybook/react-vite';
import * as lucide from 'lucide-react';
import {
  type ComponentType,
  type PropsWithChildren,
  type ReactNode,
  useEffect,
} from 'react';
import {
  I18nProvider,
  isRTL,
  setInteractionModality,
} from 'react-aria-components';
import { themes } from 'storybook/theming';

import { keepScrollInFrame, withDocsFrame } from '#/components/docs-frame';
import { addAxeRules } from '#/helpers/axe-rules';
import { checkConsole, recordConsole, watchConsole } from '#/helpers/console';
import { checkLabelInName } from '#/helpers/label-in-name';
import { resetRealInput } from '#/helpers/pointer';
import { checkThemeContrast } from '#/helpers/theme-contrast';
import { withTooltipCooldown } from '#/helpers/tooltip-cooldown';
import { viewports } from '#/helpers/viewport';
import { captureStory, watchInput } from '#/helpers/visual';

// Installs swap icons at `shadcn add` time; Storybook resolves them live.
const lucideIcons = new Map<string, unknown>(Object.entries(lucide));

function isIcon(value: unknown): value is ComponentType<IconProps> {
  return (
    typeof value === 'function' ||
    (typeof value === 'object' && value !== null && '$$typeof' in value)
  );
}

const resolveLucide: IconResolver = ({ lucide: name }, props) => {
  const Icon = lucideIcons.get(name);
  return isIcon(Icon) ? <Icon aria-hidden {...props} /> : undefined;
};

const withIcons: Decorator = (Story) => (
  <IconResolverContext value={resolveLucide}>
    <Story />
  </IconResolverContext>
);

// The toolbar lists every family's hues; a hue the family lacks would apply
// another family's block or none, so the family's own default applies instead.
function offeredPrimary(
  family: string | undefined,
  primary: string | undefined,
): string | undefined {
  const familyId = family ?? axes.family.default;
  const entry = Object.values(families).find(({ id }) => id === familyId);
  if (entry === undefined) {
    console.warn(`No theme family "${familyId}"; using the default colors.`);
    return undefined;
  }
  const choices: readonly string[] = entry.intents.primary.choices;
  return primary !== undefined && choices.includes(primary)
    ? primary
    : undefined;
}

function PalettedStory({
  canvasElement,
  children,
  family,
  primary,
}: {
  canvasElement: HTMLElement;
  children: ReactNode;
  family: string | undefined;
  primary: string | undefined;
}): ReactNode {
  useEffect(() => {
    const root = canvasElement.ownerDocument.documentElement;
    for (const [name, value] of [
      ['data-family', family],
      ['data-primary', primary],
    ] as const) {
      root.removeAttribute(name);
      if (value !== undefined) root.setAttribute(name, value);
    }
  }, [canvasElement, family, primary]);

  return children;
}

function ThemedStory({
  canvasElement,
  children,
  isDark,
}: {
  canvasElement: HTMLElement;
  children: ReactNode;
  isDark: boolean;
}): ReactNode {
  useEffect(() => {
    // Apply the theme at the document root so portaled overlays (dialogs,
    // popovers, tooltips) are themed too — works in the canvas and in autodocs.
    const root = canvasElement.ownerDocument.documentElement;
    root.classList.toggle('dark', isDark);
  }, [canvasElement, isDark]);

  return children;
}

// Unset means the default theme from theme.css; themes.css holds the rest.
const withPalette: Decorator = (Story, context) => (
  <PalettedStory
    canvasElement={context.canvasElement}
    family={context.globals.family}
    primary={offeredPrimary(context.globals.family, context.globals.primary)}
  >
    <Story />
  </PalettedStory>
);

// The test projects set VITE_STORY_THEME; a story's own theme global wins.
// Docs defaults to dark, the canvas to light; the toolbar overrides both.
function isDarkTheme(theme: string | undefined, isInDocs: boolean): boolean {
  const selected = theme ?? import.meta.env.VITE_STORY_THEME;
  return selected === 'dark' || (selected !== 'light' && isInDocs);
}

const withTheme: Decorator = (Story, context) => (
  <ThemedStory
    canvasElement={context.canvasElement}
    isDark={isDarkTheme(context.globals.theme, context.viewMode === 'docs')}
  >
    <Story />
  </ThemedStory>
);

// The root, so portaled overlays follow; but docs share one document across
// stories, where the last story's locale would win the whole page.
function LocalizedStory({
  canvasElement,
  children,
  inDocs,
  locale,
}: {
  canvasElement: HTMLElement;
  children: ReactNode;
  inDocs: boolean;
  locale: string;
}): ReactNode {
  const dir = isRTL(locale) ? 'rtl' : 'ltr';
  useEffect(() => {
    // Docs reset the root too: the preview keeps one document across views.
    const root = canvasElement.ownerDocument.documentElement;
    root.setAttribute('lang', inDocs ? 'en-US' : locale);
    root.setAttribute('dir', inDocs ? 'ltr' : dir);
  }, [canvasElement, dir, inDocs, locale]);

  return (
    <I18nProvider locale={locale}>
      {inDocs ? (
        <div dir={dir} lang={locale}>
          {children}
        </div>
      ) : (
        children
      )}
    </I18nProvider>
  );
}

// Storybook draws the docs page and its story frames in its own theme, so
// it follows the toolbar too; app.css gives the frames the theme's tokens.
function ThemedDocsContainer({
  children,
  context,
}: PropsWithChildren<DocsContainerProps>): ReactNode {
  const theme: string | undefined =
    context.componentStories().length > 0
      ? context.getStoryContext(context.storyById()).globals.theme
      : undefined;
  return (
    <DocsContainer
      context={context}
      theme={isDarkTheme(theme, true) ? themes.dark : themes.light}
    >
      {children}
    </DocsContainer>
  );
}

const withLocale: Decorator = (Story, context) => {
  const locale: string = context.globals.locale ?? 'en-US';
  return (
    <LocalizedStory
      canvasElement={context.canvasElement}
      inDocs={context.viewMode === 'docs'}
      locale={locale}
    >
      <Story />
    </LocalizedStory>
  );
};

export default definePreview({
  addons: [addonA11y(), addonDocs()],
  afterEach: async (context) => {
    addAxeRules(context.parameters);
    await checkLabelInName();
    await captureStory(context);
    await checkThemeContrast(context);
    await checkConsole();
  },
  beforeAll: () => {
    keepScrollInFrame();
    return recordConsole();
  },
  beforeEach: [
    watchConsole,
    async () => {
      await resetRealInput();
      // React Aria keeps the last input type page-wide, and it decides whether
      // focus moved by a component draws a ring; keyboard draws one, as a fresh
      // page's unset type does.
      setInteractionModality('keyboard');
      return watchInput();
    },
  ],
  decorators: [
    withDocsFrame,
    withTheme,
    withPalette,
    withLocale,
    withIcons,
    withTooltipCooldown,
  ],
  globalTypes: {
    family: {
      description: 'Gray family',
      toolbar: {
        dynamicTitle: true,
        icon: 'paintbrush',
        items: [
          { title: 'Default family', value: undefined },
          ...Object.keys(families).map((value) => ({ title: value, value })),
        ],
      },
    },
    locale: {
      description: 'Locale and text direction',
      toolbar: {
        dynamicTitle: true,
        icon: 'globe',
        items: [
          { title: 'English (LTR)', value: 'en-US' },
          { title: 'Arabic (RTL)', value: 'ar-EG' },
        ],
      },
    },
    primary: {
      description: 'Primary color',
      toolbar: {
        dynamicTitle: true,
        icon: 'circle',
        items: [
          { title: 'Default primary', value: undefined },
          ...primaryHues(Object.values(families))
            .toSorted((a, b) => a.localeCompare(b))
            .map((value) => ({ title: value, value })),
        ],
      },
    },
    theme: {
      description: 'Theme',
      toolbar: {
        dynamicTitle: true,
        icon: 'circlehollow',
        items: [
          { title: 'Light', value: 'light' },
          { title: 'Dark', value: 'dark' },
        ],
      },
    },
  },
  parameters: {
    a11y: {
      // React Aria's live announcer keeps a node labelled by a pending button's
      // id for up to 7s after the button unmounts; it isn't markup we render.
      context: { exclude: ['[data-live-announcer]'] },
      // The Visual workflow repeats runs that already checked.
      test: import.meta.env.VITE_VISUAL === 'true' ? 'off' : 'error',
    },
    controls: {
      matchers: { color: /(?:background|color)$/iu, date: /Date$/iu },
    },
    docs: { container: ThemedDocsContainer },
    viewport: { options: viewports },
  },
  tags: ['autodocs'],
});
