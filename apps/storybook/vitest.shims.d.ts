/// <reference types="@vitest/browser-playwright" />

interface ImportMetaEnv {
  readonly VITE_CHECK_DARK?: string;
  readonly VITE_STORY_THEME?: 'dark' | 'light';
  readonly VITE_VISUAL?: string;
}
