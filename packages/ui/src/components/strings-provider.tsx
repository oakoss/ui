import { createContext, type ReactNode, use, useMemo } from 'react';

declare global {
  // Each component adds its group. Global, since shadcn rewrites import paths
  // but not a `declare module` one; see components.md.
  interface OakossUiStrings {}
}

// Any part of the installed components' text; `satisfies OakossUiStrings`
// asks for all of it.
export type PartialStrings = {
  [G in keyof OakossUiStrings]?:
    | {
        [K in keyof OakossUiStrings[G]]?: OakossUiStrings[G][K] | undefined;
      }
    | undefined;
};

export type StringsProviderProps = {
  children: ReactNode;
  strings: PartialStrings;
};

// Outermost first.
const StringsContext = createContext<readonly PartialStrings[]>([]);

export function StringsProvider({ children, strings }: StringsProviderProps) {
  const outer = use(StringsContext);
  const layers = useMemo(() => [...outer, strings], [outer, strings]);
  return <StringsContext value={layers}>{children}</StringsContext>;
}

// A component's text: what the app's providers word, the nearest one first,
// over the English defaults. A prop goes before it: `label ?? strings.label`.
export function useStrings<
  G extends keyof OakossUiStrings,
  D extends Partial<OakossUiStrings[G]>,
>(group: G, defaults: D): D & Partial<OakossUiStrings[G]> {
  const layers = use(StringsContext);
  return Object.assign(
    {},
    defaults,
    ...layers.map((layer) => worded(layer[group] ?? {})),
  );
}

// A blank string, as an export writes one nobody translated, words nothing.
function worded(strings: object) {
  return Object.fromEntries(
    Object.entries(strings).filter(
      ([, value]) =>
        value !== null &&
        value !== undefined &&
        (typeof value !== 'string' || value.trim() !== ''),
    ),
  );
}
