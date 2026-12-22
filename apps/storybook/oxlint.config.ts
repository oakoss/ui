import base from '@oakoss/oxlint-config/base';
import { compose } from '@oakoss/oxlint-config/compose';
import react from '@oakoss/oxlint-config/react';
import tailwind from '@oakoss/oxlint-config/tailwind';
import vitest from '@oakoss/oxlint-config/vitest';
import { defineConfig } from 'oxlint';

const stories = defineConfig({
  overrides: [
    // Play functions drive one pointer and keyboard, so each interaction has
    // to finish before the next.
    { files: ['**/*.stories.tsx'], rules: { 'no-await-in-loop': 'off' } },
    // Stories split by reason, not length, as code does; see testing.md.
    {
      files: ['{.storybook,src}/**/*.{ts,tsx}'],
      rules: { 'max-lines': ['error', { max: 600 }] },
    },
  ],
});

export default defineConfig(compose(base, react, tailwind, vitest, stories));
