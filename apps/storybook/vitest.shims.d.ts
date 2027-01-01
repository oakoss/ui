/// <reference types="@vitest/browser-playwright" />

interface ImportMetaEnv {
  readonly VITE_CHECK_THEMES?: string;
  readonly VITE_STORY_THEME?: 'dark' | 'light';
  readonly VITE_VISUAL?: string;
}
