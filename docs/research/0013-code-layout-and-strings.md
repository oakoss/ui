# Research: Where Code Lives, and a Strings Provider

Date: 2026-12-14
Related: UI-234 (code layout migration) · UI-264 (strings provider) · [components.md](../best-practices/components.md) · [registry.md](../best-practices/registry.md) · [0008 — Pinning Registry Installs](./0008-registry-version-pinning.md)

## Summary

Helpers had been split into their own files by habit: `packages/ui/src` has 55 hook and lib files, and only 6 are shared by unrelated components. Most registries surveyed ship one file per component plus a few tiny shared helpers; the rest keep a large component's extra files in its own folder. The decision: code lives in its component (or the component's folder when the 300-line cap forces a split); a family's helpers live in the family's folder; only code unrelated components must share becomes a small shared file, published as its own registry item and reached through `registryDependencies`. No code is duplicated to get there. Components work on install; anything that depends on the app (translations, persistence) plugs in through a prop or a provider, documented for people and for AI. The strings provider (UI-264) is built on these rules: English defaults in each component, `StringsProvider` and `useStrings` shared, keys typed by global interface merging. Second opinions from a Fable agent and from Codex reshaped the plan; their findings are folded in below.

## Findings

### What shadcn does with dependencies

Measured with shadcn 4.24.1 in a scratch app with local registry items:

- **Dependencies resolve transitively.** Adding an item that depends on a second item, which depends on a lib item, created all three files.
- **A differing existing file is kept by default.** shadcn asks "already exists, overwrite? (y/N)" even with `--yes`; without a terminal it keeps the app's copy. Identical files are skipped silently.
- **`--overwrite` replaces whole files, and the last item installed wins.** An item shipping a different `helper.ts` replaced it; re-adding an older item put the older one back.
- **Import specifiers are rewritten on install; `declare module` specifiers are not.** `import { useStrings } from '#/lib/strings'` became `'@/lib/strings'`; `declare module '#/lib/strings'` stayed, so module augmentation can't type an installed app.
- **A `#tag` pin isn't passed to dependencies** (see [0008](./0008-registry-version-pinning.md)); the hosted versioned registry fixes it.

### What other registries do

Read from their repositories and registries (2026-11-02 in UI-234's notes, rechecked 2026-12-14):

- **shadcn v4** (Radix, Base UI and React Aria bases): one file per component; shared files are `lib/utils` (now a one-line re-export of the `cn` npm package) and one or two hooks. The React Aria `field.tsx` is one 224-line file.
- **Intent UI:** one file for all 89 ui items; a few hooks and `primitive` (a ~10-line class helper) as their own registry items.
- **React Aria starter kits, Jolly UI, Magic UI, Park UI:** one file per component and one small utils file.
- **coss and ReUI:** large components keep their extra files in their own folder; nothing is shared across items.
- No library has a strings provider. ReUI gives each large component a typed label object.

### Where our helpers sit today

Each of the 55 non-test files under `hooks/` and `lib/` (including `lib/toast/`), counted by the files in `packages/ui/src` that import it:

| Users                | Files                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1                    | 21: `use-announce-errors`, `use-carousel-state`, `use-chart-container`, `use-chart-plot`, `use-cookie-state`, `use-data-table-state`, `use-delayed`, `use-media-query`, `use-otp-paste`, `use-toast-lifecycle`, `use-toast-region`, `use-toast-swipe`, `chart-definition`, `chart-table-model`, `cn-config`, `data-table-headers`, `data-table-state`, and in `lib/toast/` `toast-api`, `toast-clock`, `toast-promise`, `toast-stack-open` |
| One family           | 28 across Data Table, Chart, Toast, fields and Form, collections and overlays                                                                                                                                                                                                                                                                                                                                                              |
| Unrelated components | 6: `cx` (84), `recipes` (30), `empty-node` (17), `use-latest` (9), `use-scroll-region` (5), `cookies` (2); the planned strings files will join them                                                                                                                                                                                                                                                                                        |

Families are larger than one file can hold under the lint's 300-line cap. Counting every non-test file named for the family, in raw lines: Data Table 2,743 in 20 (its separately installed search and filter parts included), Chart 1,693 in 14 (with `use-stable-value`), Toast 2,154 in 18 (9 of them in `lib/toast/`, plus `use-css-vars`), and Form 461 across `form.tsx` and two hooks. For families the gain is location, not file count.

### Decisions

**Tiers.**

1. **The component's own file**, or its folder when the cap forces a split. Single-use helpers move there.
2. **The family's folder** for code a family shares (Data Table, Chart, Toast, collections, Tooltip and HoverCard), as Toast's components already sit in `feedback/toast/`. (Refined 2026-12-19 by UI-290: the folder is the component's own under `ui/<category>/`, holding its hooks and helpers too, its files import each other relatively, and unit tests no longer justify a separate file; Tooltip and HoverCard install separately, so they will share through a registry item instead (UI-282). See components.md.)
3. **A shared file, published as its own registry item,** for code unrelated components must share. Today the same helper is copied into many items' `files` lists; it becomes one item listed in `registryDependencies`.

When a second component needs some logic, it moves to the lowest tier both already install, never copied. The tiers guide review; tests enforce what's checkable: every dependency declared, unique file names, and a named owner for each shared file. `cn-config` (generated, one importer) and documented family APIs such as `useChartFormatter` are deliberate exceptions. The lint's 300-line file cap stays (superseded 2026-12-19: files in `packages/ui/src` are capped at 600 lines as a ceiling, and code splits by reason, not length; see components.md). The deliberate styling duplication between look-alike components (components.md) stays an exception to "no duplication".

**Shared files.**

- **Kept:** `cx` with the generated `cn-config`; `empty-node`; the form core; `use-scroll-region`; a `cookie-state` file merging `cookies` and `use-cookie-state`; a `collection` file merging `empty-state` and `text-value`; and the strings files.
- **Deleted:**
  - `use-latest`, where its value is read inside an effect or a listener an effect registers: `useEffectEvent` covers those once React's minimum is 19.2. React only allows an Effect Event to be called from effects, so a read from a React event handler (Toast's swipe tracker starts in `onPointerDown`) keeps a plain ref in that component. The peer range says `^19.0.0`; React 19.3.1 is installed, and the Storybook stories (light theme), the docs tests and CI's checks on #178 passed on it on 2026-12-14.
  - `use-css-vars`: the lint already allows CSS custom properties in a literal `style` object, and React's `CSSProperties` rejects a bare `--name` key (TS2353), but a style typed `CSSProperties & Record<'--name', string>` compiles with no cast, as `chart-legend`, `chart-tooltip-content` and `chart-plot-state` already do.
  - `use-delayed` and `use-media-query`, folded into their one user.
- **Spiked before deciding:** `recipes` as Tailwind `@utility` classes in the theme stylesheet (React Aria variants such as `pressed:` inside `@utility`, and tailwind-merge learning the names); `isEmptyNode` as `empty:hidden` (whether an empty description wired to a field changes what a screen reader says).
- **Grouped by purpose,** not one `utils` file: `cx` changes rarely and `recipes` with the design, and since the last install wins, separate files limit what a change overwrites.

**Shared state.** Several modules hold state other files share: `ErrorTimingContext` (`use-error-timing`), the form pending-state `WeakMap` (`form-controls`), `FormPendingContext` (`button.tsx`), the toast store (`lib/toast/toast-api`), `DataTableContext` (`use-data-table`, imported by the separately installed filter parts), `DataTableClearsContext` (`use-data-table-filters`) and `ChartContext` (`use-chart`). `createContext` and a module-level `new` find them. If an app ended up with an old copy beside a moved new one, the two would read different objects and nothing would error: a `toast()` call would reach a store no Toaster reads. Moves happen now, while no app installs from us; once one does, these modules keep their paths. Shared files only gain exports and never change shape, and the install test mixes old and new items and checks behavior, not just rendering.

**Field validation.** One registry item, two parts:

- **Core, no Field dependency,** used by Form and every field: `use-error-timing` (absorbing `use-missing-on-submit`) and `form-controls`.
- **Field side:** `use-field-requirement` (absorbing `value-missing`), `use-required-value` and `report-value-missing.tsx`; it imports `requiredMessage` from `field.tsx`.

Form's own hooks (`use-focus-invalid`, `use-announce-errors`) move into a `form` folder. (Changed 2026-12-19 with the 600-line ceiling: Form's two hooks fold into `form.tsx`, as other component files here already export hooks, and `use-required-value` merges into `report-value-missing.tsx`.)

**Works on install, plugs in through props.**

- **Iframe and shadow-DOM support stays.** It costs a few functions in `form-controls`, no files; `hasFocusWithin` becomes `matches(':focus-within')` once a story proves it inside a shadow root.
- **Sidebar and Resizable keep their cookie** by default and also take controlled props (`open`/`onOpenChange`, `layout`/`onLayoutChange`) for apps that store state elsewhere.
- **`use-overlay-open`** works around a React Aria bug (a disabled tooltip stays open); it's reported upstream and removed once fixed.

**Strings provider (UI-264).**

- `hooks/use-strings.ts` holds the context and `useStrings(group, defaults)`; a `strings-provider` component file holds `StringsProvider`, so Fast Refresh holds. (Changed 2026-12-23: one file, `components/strings-provider.tsx`, holds both, since only an edit to that file loses Fast Refresh. Required messages share a `required` group. The provider memoizes its list of layers and each component merges its own group; `useStrings(group, defaults)` takes no props. Apps check for missing strings with `satisfies OakossUiStrings`, and Toast keeps React Aria's translated Close as its fallback. A second survey, of React Aria's docs, Spectrum, Cloudscape, MUI and Ant, kept the rest: those design systems ship languages, and we leave them to the app.) Precedence: prop, then provider, then the English default. The provider merges per group, memoizes the merge itself, and a nested provider overrides per key.
- Keys are grouped by component and named after the prop (`strings={{ dialog: { closeLabel: 'Fermer' } }}`), with functions for interpolated text. No `common` group: translations often differ by context. Defaults outside components (Data Table's column helpers) resolve wherever they're read, including column metadata the announcer reads.
- Each component declares its group with `declare global { interface OakossUiStrings { … } }`. Measured with tsc: an app with only some components compiles, and a typo'd key or group, or a group for an uninstalled component, is a compile error. It needs an oxlint exception (`consistent-type-definitions` is set to `type`, and only an interface merges); a registry test keeps it narrow by failing on any other `interface` in component files and on duplicate group names. Two drifted copies of the components in one TypeScript program conflict, so the docs say one copy per program.
- English defaults use `count === 1` for plurals and pass raw counts; an app's own functions format numbers for its locale. We ship no translations. React Aria's built-in strings follow its own `I18nProvider`, so the Localization guide shows switching both together.
- Server components aren't supported yet: function strings can't cross from server to client. The guide says so and points to UI-211.
- Tests: a precedence matrix (prop, provider, nested provider, partial and undefined overrides, native and aria validation, locale change, a live-region update), keeping the existing rules that a blank `requiredLabel` is rejected and the native message is reworded only when overridden; negative type tests from isolated app fixtures (provider only, a component subset, invalid keys, a partial group, function parameters); and a server-render and hydration test. A pseudo-locale bracket test was dropped: React Aria's and the browser's strings aren't ours, and it can't prove what a screen reader hears.

### Order

1. **CI install test.** `shadcn add` into a fresh app through the hosted release path (`releaseItem` rewrites dependency addresses), build and render; plus an upgrade case that mixes a previous release with new items, non-interactively, and checks Form and field timing and pending state; plus a check that shared files' export names only grow between releases.
2. **Safe deletions and React 19.2:** `use-latest` where effects read it, `use-css-vars`, the two single-user hooks, the peer range and the installation page.
3. **Field validation** as one item with its core and field side.
4. **Strings layer 1 (UI-264):** the rules in the docs, `use-strings` and `strings-provider`, the form fields' required messages, one unrelated component (Dialog) to prove the provider outside forms, the tests above, and a Localization guide.
5. **One family at a time:** Data Table, Chart, Toast, then collections and overlays and the remaining single-user files.
6. **The two CSS spikes**, then whichever moves they support.
7. **Strings layer 2:** the remaining components and a strings reference page generated from source.
8. **A Setup guide** an assistant can follow in one pass (theme, `I18nProvider`, `StringsProvider`, persistence), and an Install note on each component page saying what, if anything, to wire.

Each migration PR carries a bump file whose release note gives migration steps, not only "files moved". Hooks keep their names when they move.

### Open checks

- Whether Chrome, Firefox and Safari make scrollable areas keyboard-focusable on their own, which would let `use-scroll-region` shrink.
- Whether `matches(':focus-within')` matches `hasFocusWithin` inside a shadow root.
- The two CSS spikes above.

## Sources

- [shadcn registry: getting started](https://ui.shadcn.com/docs/registry/getting-started), [FAQ](https://ui.shadcn.com/docs/registry/faq), [GitHub registries](https://ui.shadcn.com/docs/registry/github), [CLI](https://ui.shadcn.com/docs/cli)
- [shadcn React Aria base registry](https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/bases/aria/ui/_registry.ts)
- [Intent UI registry](https://github.com/irsyadadl/intentui/blob/4.x/registry.json), [coss registry](https://github.com/cosscom/ui/blob/main/apps/ui/registry.json), [ReUI components](https://github.com/keenthemes/reui/tree/main/registry-reui/bases/base/reui), [React Aria registry build](https://github.com/adobe/react-spectrum/blob/main/scripts/buildRegistry.mjs)
- shadcn issues on overwriting: [#7672](https://github.com/shadcn-ui/ui/issues/7672), [#10119](https://github.com/shadcn-ui/ui/issues/10119), [#2375](https://github.com/shadcn-ui/ui/issues/2375)
- [React Aria internationalization](https://react-aria.adobe.com/quality#internationalization), [React: useContext](https://react.dev/reference/react/useContext), [React: 'use client'](https://react.dev/reference/rsc/use-client)
