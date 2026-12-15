import base from '@oakoss/oxlint-config/base';
import { compose } from '@oakoss/oxlint-config/compose';
import vitest from '@oakoss/oxlint-config/vitest';
import { defineConfig } from 'oxlint';

export default defineConfig({
  ...compose(base, vitest),
  ignorePatterns: [
    'node_modules',
    'dist',
    'coverage',
    'test-results',
    'storybook-static',
    // An app the install test copies out and installs; its packages exist only there.
    'tooling/install-fixture',
  ],
  options: {
    maxWarnings: 0,
    reportUnusedDisableDirectives: 'error',
    typeAware: true,
  },
});
