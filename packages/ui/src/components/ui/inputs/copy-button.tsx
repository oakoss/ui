import { type ReactNode, useEffect, useRef, useState } from 'react';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { Button, type ButtonProps } from '#/components/ui/inputs/button';
import { announce } from '#/lib/announce';

const defaultStrings = { copiedLabel: 'Copied', failedLabel: 'Couldn’t copy' };

declare global {
  interface OakossUiStrings {
    copyButton: typeof defaultStrings;
  }
}

export type CopyButtonProps = {
  // A function runs on each press, and has to return the text at once.
  text: CopyText;
} & CopyButtonLabel &
  DistributiveOmit<ButtonProps, 'children'> &
  UseCopyOptions;

export type CopyResult = 'copied' | 'failed';

export type CopyText = (() => string) | string;

export type UseCopyOptions = {
  // What a screen reader hears; an empty string says nothing.
  copiedLabel?: string | undefined;
  failedLabel?: string | undefined;
  onResult?: ((result: CopyResult) => void) | undefined;
};

type CopyButtonLabel =
  | { 'aria-label': string; children?: undefined }
  | { 'aria-labelledby': string; children?: undefined }
  | { children: NonNullable<ReactNode> };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

const resultDuration = 2000;

// Its name, width and focus stay as they are; only the icon shows the result.
export function CopyButton({
  children,
  copiedLabel,
  failedLabel,
  onPress,
  onResult,
  text,
  ...props
}: CopyButtonProps) {
  const { copy, result } = useCopy({ copiedLabel, failedLabel, onResult });
  return (
    <Button
      data-slot="copy-button"
      {...props}
      data-result={result}
      onPress={(event) => {
        onPress?.(event);
        void copy(text);
      }}
    >
      <ResultIcon isInline={children !== undefined} result={result} />
      {children}
    </Button>
  );
}

// Copies, announces the result and holds it for two seconds, for a control
// that isn't a CopyButton, such as a menu item.
export function useCopy({
  copiedLabel,
  failedLabel,
  onResult,
}: UseCopyOptions = {}) {
  const strings = useStrings('copyButton', defaultStrings, {
    copiedLabel,
    failedLabel,
  });
  const [result, setResult] = useState<CopyResult>();
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestRef = useRef(0);
  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
    },
    [],
  );
  const copy = async (text: CopyText) => {
    latestRef.current += 1;
    const press = latestRef.current;
    const next = await write(text);
    // A slow write can settle after a newer press's.
    if (press !== latestRef.current) return;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setResult(undefined);
    }, resultDuration);
    setResult(next);
    announce(next === 'copied' ? strings.copiedLabel : strings.failedLabel);
    onResult?.(next);
  };
  return { copy, result };
}

// An error in the app's own function shows as a failure, and is reported.
function resolve(text: CopyText) {
  if (typeof text === 'string') return text;
  try {
    return text();
  } catch (error) {
    reportError(error);
    throw error;
  }
}

function ResultIcon({
  isInline,
  result,
}: {
  isInline: boolean;
  result: CopyResult | undefined;
}) {
  const props = isInline ? { 'data-icon': 'inline-start' } : {};
  if (result === 'copied') return <Icon.Check {...props} />;
  if (result === 'failed') return <Icon.TriangleAlert {...props} />;
  return <Icon.Copy {...props} />;
}

// The clipboard is missing on a page that isn't secure, and a browser can
// refuse a write.
async function write(text: CopyText): Promise<CopyResult> {
  try {
    await navigator.clipboard.writeText(resolve(text));
    return 'copied';
  } catch {
    return 'failed';
  }
}
