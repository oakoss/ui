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
    | { [K in keyof Group<G>]?: Group<G>[K] | null | undefined }
    | undefined;
};

export type StringsProviderProps = {
  children: ReactNode;
  strings: PartialStrings;
};

// A group is optional when its strings have translated defaults, as Toast's do.
type Group<G extends keyof OakossUiStrings> = NonNullable<OakossUiStrings[G]>;

// Outermost first.
const StringsContext = createContext<readonly PartialStrings[]>([]);

export function StringsProvider({ children, strings }: StringsProviderProps) {
  const outer = use(StringsContext);
  const layers = useMemo(() => [...outer, strings], [outer, strings]);
  return <StringsContext value={layers}>{children}</StringsContext>;
}

// A component's text: what the app's providers word, the nearest one first,
// over the English defaults. A prop goes before it: `label ?? strings.label`,
// or `own` for several, where only undefined falls through.
export function useStrings<
  G extends keyof OakossUiStrings,
  D extends Partial<Group<G>>,
>(
  group: G,
  defaults: D,
  own: { [K in keyof Group<G>]?: Group<G>[K] | undefined } = {},
): D & Partial<Group<G>> {
  const layers = use(StringsContext);
  const text: object[] = [defaults];
  for (const layer of layers) {
    text.push(worded(layer[group] ?? {}, Object.assign({}, ...text)));
  }
  const set = Object.entries(own).filter(([, value]) => value !== undefined);
  return Object.assign({}, ...text, Object.fromEntries(set));
}

function isBlank(value: unknown) {
  return (
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '')
  );
}

// A blank string, as an export writes one nobody translated, words nothing,
// and so does a function that returns one. Plain text where a function goes,
// which an untyped dictionary can hold, would crash the component.
function worded(strings: object, outer: object) {
  const fallbacks = new Map<string, unknown>(Object.entries(outer));
  const entries: [string, unknown][] = Object.entries(strings);
  return Object.fromEntries(
    entries.flatMap(([key, value]) => {
      if (isBlank(value)) return [];
      const fallback = fallbacks.get(key);
      if (typeof fallback !== 'function') return [[key, value]];
      if (typeof value !== 'function') return [];
      const call = (...args: unknown[]): unknown => {
        const text: unknown = Reflect.apply(value, undefined, args);
        return isBlank(text) ? Reflect.apply(fallback, undefined, args) : text;
      };
      return [[key, call]];
    }),
  );
}
