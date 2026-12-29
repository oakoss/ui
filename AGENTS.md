<!-- intent-skills:start -->

## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:

- Run `pnpm exec intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm exec intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.

<!-- intent-skills:end -->

# Layout and conventions

Read every file whose trigger matches before acting:

- Work that spans packages, touches the registry or theme pipeline, or needs the repo's layout: `ARCHITECTURE.md`
- Writing or changing a component in `packages/ui`: `docs/best-practices/components.md`. A new component also adds stories, a registry item and a docs page, so read the other three as well.
- Writing stories or tests: `docs/best-practices/testing.md`
- Adding or changing items in `packages/ui/registry.json`: `docs/best-practices/registry.md`
- Writing or changing a component page or a recipe in `apps/docs`: `docs/best-practices/docs-pages.md`

When a review or discussion settles a new convention, add it to the matching file, with its reason, instead of a comment in the component.

# Comment policy

Comments are useful when they add value. Keep them clean and minimal.

A good comment:

- Is accurate (matches the code; remove if stale)
- Earns its place (explains WHY or non-obvious context, not WHAT)
- Is concise (one or two lines unless documenting a complex invariant)

Avoid:

- Restating what the code does
- Section markers like `// ===== HELPERS =====`
- Hedge words, apologies, "obviously", "basically", "just"
- "Note:" / "Important:" prefixes when surrounding text already conveys importance
- TODOs without ticket references
- Cross-references that belong in the PR description ("added for X", "used by Y")
- Multi-line comments on trivial code
- AI-flavored phrasings ("Here we...", "Let's...", "This...")
- Dependency versions ("Tailwind CSS 4.3.3's scales"); name the package, and let a test against the installed version catch drift. A version stays where it scopes a measured quirk ("on shadcn 4.21.4"), and in dated `docs/research/` records.

When in doubt: keep the comment, but make it tighter.

# Fix-vs-defer policy

When addressing review findings (from the review-cycle skill, PR comments, or any other reviewer):

Default to fixing inline. Defer to a follow-up only if:

- The fix is substantially more work than writing the follow-up itself
- The fix requires architectural changes spanning files outside this PR scope
- The fix requires a new dependency or schema migration not in this PR
- The fix would invalidate unrelated tests

If you can describe the fix in one sentence, just do the fix.

When deferring, briefly state which criterion above applies.

# Releasing

`@oakoss/ui` is the one release: [oakum](https://github.com/oakoss/oakum) versions it and tags `v<version>`, and each tag deploys ui.oakoss.dev with that release's registry. Config lives in `.changeset/_config.toml`.

- **A PR that changes `packages/ui` adds a bump file:** `pnpm exec oakum add --packages '@oakoss/ui:<patch|minor|major>' --message "…"`, or `--packages '@oakoss/ui:none'` when nothing ships (tests, internal refactors). CI's `oakum` job fails without one. `pnpm exec oakum generate` drafts one from the branch's commits; trim the `chore` and `test` entries it counts as patches, and any line for `oakoss-ui`, which `check --strict` rejects.
- **A docs fix that should go live adds a patch bump file too.** ui.oakoss.dev deploys only from release tags, so a docs-only merge with no bump file waits for the next release.
- **Releases are CI's job.** Each merge to `main` opens or updates the version PR (`oakum/version-packages`) from its bump files, and `gh workflow run oakum` does the same by hand; merging the version PR tags the version and creates the GitHub release, and the same oakum run deploys the docs through `release-docs.yml`, so a failed deploy turns the merger's run red. `gh workflow run release-docs.yml -f tag=v<version>` redeploys the newest release by hand. Don't run `oakum version` or `oakum release` locally, and don't push to, update, or close and reopen the version PR: CI checks any run a person triggers there and fails it until `gh workflow run oakum` rewrites the branch.
- **Before asking to merge the version PR, run the stories in Safari's engine** on a Mac, with `pnpm --filter @oakoss/storybook test:webkit`. CI runs only Chromium.
- **Upgrading oakum:** bump the exact `@oakoss/oakum` pin in `package.json` and run `pnpm exec oakum upgrade` in the same PR, which regenerates `.changeset/_schema.json` and removes deprecated config keys.

# Task tracking

<!-- tm:start -->

This repo tracks its work in tm. Run `tm guide` for how to work with it.
<!-- tm:end -->

- **A commit that finishes an Issue carries `Closes UI-n`.** Run `tm git scan` after a merge to `main`; it moves each Issue such a commit names to done. `/pr-kit:merge` runs it; after a merge in GitHub's UI, `git fetch` and run it yourself, since it reads `origin/main` as this clone last fetched it.
- **Old beads ids live in each Issue's comments.** Work moved from beads keeps a "Was beads `ui-…`" comment, so `tm list --all ui-9re.5` finds the Issue a `ui-…` reference in a description, commit or pull request meant; without `--all`, a finished one is missed.
- **The Workspace lives in `~/.tm` on this machine,** mapped by `.config/tm.toml`; a fresh clone restores it from a `tm export` when `tm init` asks.
