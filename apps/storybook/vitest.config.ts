import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { globSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  configDefaults,
  defineConfig,
  type TestProjectInlineConfiguration,
} from 'vitest/config';
import {
  BaseSequencer,
  type BrowserCommand,
  type BrowserConfigOptions,
  type TestSpecification,
} from 'vitest/node';

// Hover checks run only while the pointer is in the viewport, so parking it
// outside leaves nothing hovered; Playwright parks a reused page at (-1, -1).
const movePointerOffscreen: BrowserCommand = ({ page }) =>
  page.mouse.move(-10, -10);

const emulateReducedMotion: BrowserCommand<[isReduced: boolean]> = (
  { page },
  isReduced,
) =>
  page.emulateMedia({ reducedMotion: isReduced ? 'reduce' : 'no-preference' });

// Vitest splits files over `--shard` jobs by count, which left the slowest job
// about 30s behind the others. This gives the largest file left to the
// lightest job, a file's size standing in for its time. Every job has to
// compute the same split, so nothing here depends on the order the projects
// finish their file searches in.
class BalancedShards extends BaseSequencer {
  override shard(files: TestSpecification[]) {
    const { count = 1, index = 1 } = this.ctx.config.shard ?? {};
    const jobs = Array.from({ length: count }, () => ({
      files: [] as TestSpecification[],
      weight: 0,
    }));
    const weighed = files
      .map((file) => ({
        file,
        key: `${file.project.name} ${file.moduleId}`,
        weight: weightOf(file),
      }))
      .toSorted((a, b) => a.key.localeCompare(b.key))
      .toSorted((a, b) => b.weight - a.weight);
    for (const { file, weight } of weighed) {
      const [lightest] = jobs.toSorted((a, b) => a.weight - b.weight);
      lightest?.files.push(file);
      if (lightest) lightest.weight += weight;
    }
    return Promise.resolve(jobs[index - 1]?.files ?? []);
  }
}

// Loading any file costs about as much as running 2 kB of stories, and a
// project that runs one tag runs a few of a file's stories.
function weightOf({ moduleId, project }: TestSpecification) {
  const { size } = statSync(moduleId);
  const isTagged = projects.some(
    ({ name, tag }) => tag !== undefined && project.name.startsWith(name),
  );
  return 2000 + (isTagged ? size / 5 : size);
}

// Visual runs (VITE_VISUAL) write one image per story and project.
const screenshotPath = ({
  arg,
  ext,
  project,
  root,
}: {
  arg: string;
  ext: string;
  project: { name: string };
  root: string;
}) =>
  path.join(
    root,
    '.visual',
    project.name.split(' ', 1)[0] ?? project.name,
    `${arg}${ext}`,
  );

// The CLI and CI run, and axe-check, every story in both themes, plus stories
// tagged forced-colors under Windows High Contrast emulation, in its light and
// dark palettes. Storybook's test panel gets light only: it names every project
// after the config directory, so two projects collide.
const isPanel = process.env.VITEST_STORYBOOK === 'true';
const isCI = process.env.CI === 'true';
const isVisual = process.env.VITE_VISUAL === 'true';

// Safari's engine runs the light stories too, on a Mac only: on CI's Linux it
// drops secure cookies on localhost and reports scrolls late.
const hasWebKit = process.platform === 'darwin' && !isCI && !isPanel;

type Project = {
  forcedColors?: boolean;
  name: string;
  // Runs only the stories with this tag.
  tag?: string;
  theme: 'dark' | 'light';
};

const panelProjects: Project[] = [{ name: 'light', theme: 'light' }];
const projects: Project[] = isPanel
  ? panelProjects
  : [
      ...panelProjects,
      // Light stories check their contrast in dark as they end, so only those
      // that read colors run here. Screenshots need them all.
      { name: 'dark', theme: 'dark', ...(!isVisual && { tag: 'dark' }) },
      {
        forcedColors: true,
        name: 'forced-colors',
        tag: 'forced-colors',
        theme: 'light',
      },
      {
        forcedColors: true,
        name: 'forced-colors-dark',
        tag: 'forced-colors',
        theme: 'dark',
      },
    ];

function browserOf({
  forcedColors = false,
  name,
  theme,
}: Project): BrowserConfigOptions {
  return {
    commands: { emulateReducedMotion, movePointerOffscreen },
    enabled: true,
    expect: { toMatchScreenshot: { resolveScreenshotPath: screenshotPath } },
    headless: true,
    instances: [
      { browser: 'chromium' },
      ...(hasWebKit && name === 'light'
        ? [{ browser: 'webkit', name: 'webkit' } as const]
        : []),
    ],
    // Chromium picks the forced palette from the color scheme.
    provider: playwright(
      forcedColors
        ? { contextOptions: { colorScheme: theme, forcedColors: 'active' } }
        : {},
    ),
  };
}

// The plugin filters stories by tag only after loading their file, so files
// that never name the tag are left out here.
function filesWithout(tag: string) {
  return globSync('src/**/*.stories.tsx', { cwd: import.meta.dirname }).filter(
    (file) =>
      !new RegExp(`['"\`]${tag}['"\`]`, 'u').test(
        readFileSync(path.join(import.meta.dirname, file), 'utf-8'),
      ),
  );
}

function storyProject(
  project: Project,
  index: number,
): TestProjectInlineConfiguration {
  const { name, tag, theme } = project;
  return {
    define: {
      'import.meta.env.VITE_CHECK_THEMES': JSON.stringify(
        String(name === 'light' && !isVisual),
      ),
      'import.meta.env.VITE_STORY_THEME': JSON.stringify(theme),
      // React Aria's Virtualizer reads it in tests, where it would otherwise
      // render every row.
      'process.env.VIRT_ON': '"true"',
    },
    plugins: [
      storybookTest({
        configDir: path.join(import.meta.dirname, '.storybook'),
        tags:
          tag === undefined
            ? { exclude: ['forced-colors'] }
            : { include: [tag] },
      }),
    ],
    test: {
      // Storybook's plugin blocks file writes, screenshots included, unless
      // the project allows them.
      api: { allowWrite: isVisual },
      browser: browserOf(project),
      ...(tag !== undefined && { exclude: filesWithout(tag) }),
      name,
      retry: isCI ? 1 : 0,
      ...(isCI && { sequence: { groupOrder: index } }),
    },
  };
}

// Month names come from each engine's own data, so the reader's tests, which
// packages/ui runs in Node, run in the browsers too.
const readerProject: TestProjectInlineConfiguration = {
  test: {
    browser: {
      enabled: true,
      headless: true,
      instances: [
        { browser: 'chromium', name: 'reader' },
        ...(hasWebKit
          ? [{ browser: 'webkit', name: 'reader-webkit' } as const]
          : []),
      ],
      provider: playwright(),
      screenshotFailures: false,
    },
    dir: path.join(import.meta.dirname, '../../packages/ui/src/lib'),
    include: ['read-date.test.ts'],
    name: 'reader',
  },
};

export default defineConfig({
  test: {
    // CI runs story files one at a time, one project after another: on a
    // shared runner, parallel browser files starve each other's timers. Visual
    // runs end most stories that wait on one, so they take two at a time.
    fileParallelism: !isCI || isVisual,
    // Locally, half the cores leave room for the docs build and browser
    // tests, which `turbo run test` runs at the same time.
    maxWorkers: isVisual ? 2 : '50%',
    // CI uploads the HTML report, which holds each failed story's page.
    ...(isCI && {
      reporters: [...configDefaults.reporters, ['html', { singleFile: true }]],
    }),
    projects: [
      { test: { include: ['scripts/**/*.test.ts'], name: 'scripts' } },
      ...(isPanel || isVisual ? [] : [readerProject]),
      ...projects.map((project, index) => storyProject(project, index)),
    ],
    // Only CI shards, and a sequencer turns off `--sequence.shuffle.files`.
    ...(isCI && { sequence: { sequencer: BalancedShards } }),
    // A failing story's console output reaches the CI log.
    silent: 'passed-only',
  },
});
