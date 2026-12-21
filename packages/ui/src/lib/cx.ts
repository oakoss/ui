import type { ClassNameValue } from 'cn';

import { createCn } from 'cn/config';
import { composeRenderProps } from 'react-aria-components';

import { cnTheme } from '#/lib/cn-config';

export type ClassInput =
  | ClassNameValue
  | readonly ClassInput[]
  | Record<string, boolean | null | undefined>;

type Render<T> = ((values: T) => string) | string | undefined;

export const cn: (...inputs: ClassInput[]) => string = createCn({
  extend: { theme: cnTheme },
});

export function cx<T = unknown>(
  base: ClassInput,
  className?: Render<T>,
): (values: T) => string {
  return composeRenderProps(className, (resolved) => cn(base, resolved));
}

// The props without the undefined ones, typed optional, for a value a
// component reads itself and passes to a React Aria prop that, under
// exactOptionalPropertyTypes, rejects an explicit undefined.
export function defined<T extends object>(
  props: T,
): {
  [K in keyof T]?: NonNullable<T[K]> | (null & T[K]);
} {
  const result: { [K in keyof T]?: NonNullable<T[K]> | (null & T[K]) } = {};
  for (const key in props) {
    const value = props[key];
    if (value !== undefined) result[key] = value;
  }
  return result;
}
