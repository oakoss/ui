import type { Family } from '#/family';
import type { Style } from '#/style';
import type { ThemeTokens } from '#/theme';
import type { Typography } from '#/typography';

import {
  type Declarations,
  fieldColor,
  formatColor,
  labelOpacity,
  resolved,
  styleDeclarations,
  typographyDeclarations,
  zIndexDeclarations,
} from '#/css';

export type CssVars = {
  dark: Record<string, string>;
  light: Record<string, string>;
  theme: Record<string, string>;
};

/**
A family's colors and the strength of Sidebar's labels, for a
`theme-<family>` item that depends on the `theme` item: shadcn installs the
dependency first and the family's values win, while style and type tokens
stay single-sourced in `theme`.
*/
export function familyCssVars(
  family: Family,
  style: Style,
  primary?: string,
  darkFlavor?: string,
): Pick<CssVars, 'dark' | 'light'> {
  const light = resolved(family, 'light', primary);
  const dark = resolved(family, 'dark', primary, darkFlavor);
  return {
    dark: {
      field: fieldColor(style, 'dark', dark),
      'sidebar-label-opacity': labelOpacity(dark),
      ...colors(dark),
    },
    light: {
      field: fieldColor(style, 'light', light),
      'sidebar-label-opacity': labelOpacity(light),
      ...colors(light),
    },
  };
}

/**
The default theme as a shadcn `registry:theme` item's `cssVars`. shadcn
writes `light` to `:root` and `dark` to `.dark`, bridging only literal
colors to `--color-*`, so values are resolved rather than `var()` aliases.
It bridges any other value to itself in `@theme inline`, so style tokens go
in `theme`, except `radius`, which it expands into the radius scale.
`sidebar-label-opacity` differs by mode, and its `:root` and `.dark` values
win over the bridge.
*/
export function registryCssVars(
  family: Family,
  style: Style,
  typography: Typography,
): CssVars {
  const { dark, light } = familyCssVars(family, style);
  const styleVars = styleDeclarations(style);
  return {
    dark,
    light: {
      ...unprefix(styleVars.root.filter((entry) => isRadius(entry))),
      ...light,
    },
    theme: {
      'color-field': 'var(--field)',
      ...unprefix(styleVars.root.filter((entry) => !isRadius(entry))),
      ...unprefix(zIndexDeclarations()),
      ...unprefix(styleVars.theme),
      ...unprefix(typographyDeclarations(typography)),
    },
  };
}

function colors(tokens: ThemeTokens): Record<string, string> {
  return Object.fromEntries(
    Object.entries(tokens).map(([name, color]) => [name, formatColor(color)]),
  );
}

function isRadius([name]: readonly [string, string]): boolean {
  return name === '--radius';
}

// Registry keys omit the leading `--`.
function unprefix(declarations: Declarations): Record<string, string> {
  return Object.fromEntries(
    declarations.map(([name, value]) => [name.slice(2), value]),
  );
}
