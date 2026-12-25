import {
  type ComponentProps,
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import { mergeRefs } from 'react-aria';
import {
  Form as AriaForm,
  type FormProps as AriaFormProps,
} from 'react-aria-components';
import { useFormStatus } from 'react-dom';

import { FormPendingContext } from '#/components/ui/inputs/button';
import {
  type ErrorTiming,
  ErrorTimingContext,
  isFormPending,
  reportFormPending,
} from '#/hooks/use-field-validation';
import { cn, defined } from '#/lib/cx';

import { readCommitErrors, watchInvalid } from './form-invalid';

export type FocusInvalidOptions = {
  isEnabled?: boolean;
  validationErrors?: AriaFormProps['validationErrors'];
};

export type FormProps = {
  errorTiming?: ErrorTiming;
  focusInvalid?: boolean;
  isPending?: boolean;
  ref?: Ref<HTMLFormElement>;
} & AriaFormProps;

export function Form({
  children,
  className,
  errorTiming,
  focusInvalid = true,
  isPending,
  onInvalid,
  ref,
  validationErrors,
  ...props
}: FormProps) {
  // The hooks hold their own ref, so a function ref that changes every render
  // doesn't restart them between a submit and its errors.
  const formRef = useRef<HTMLFormElement>(null);
  const mergedRef = useMemo(() => mergeRefs(formRef, ref), [ref]);
  const regionRef = useRef<HTMLDivElement>(null);
  const watcherRef = useWatchInvalid(
    formRef,
    { isEnabled: focusInvalid, ...defined({ validationErrors }) },
    { isAria: props.validationBehavior === 'aria', regionRef },
  );
  const pendingRef = useNoSubmitWhilePending(formRef);
  return (
    <AriaForm
      data-slot="form"
      {...props}
      className={cn('flex flex-col gap-6', className)}
      onInvalid={(event) => {
        onInvalid?.(event);
        watcherRef.current?.heard(event.nativeEvent);
      }}
      ref={mergedRef}
      {...defined({ validationErrors })}
    >
      <FormPending
        hasAction={props.action !== undefined}
        isPending={isPending}
        pendingRef={pendingRef}
      >
        <ErrorTimingContext value={errorTiming}>{children}</ErrorTimingContext>
      </FormPending>
      <div
        aria-live="polite"
        className="sr-only"
        data-slot="form-announcer"
        ref={regionRef}
      />
    </AriaForm>
  );
}

export function FormActions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('flex flex-wrap items-center gap-3', className)}
      data-slot="form-actions"
      {...props}
    />
  );
}

// After a submit attempt, focuses the form's first invalid field, opening the
// closed sections around it, and again when `validationErrors` changes, until
// the user's next key or pointer press. See components.md.
export function useFocusInvalid(
  ref: RefObject<HTMLFormElement | null>,
  options: FocusInvalidOptions = {},
): void {
  useWatchInvalid(ref, options);
}

function blockSubmitsWhilePending(
  form: HTMLFormElement,
  pendingRef: RefObject<boolean>,
) {
  const release = reportFormPending(form, () => pendingRef.current);
  // Stops bubble-phase handlers (React's onSubmit) and the default (the
  // browser's submit, React's action); capture-phase listeners still see it.
  const onSubmit = (event: Event) => {
    if (!isFormPending(form)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  form.addEventListener('submit', onSubmit, { capture: true });
  return () => {
    release();
    form.removeEventListener('submit', onSubmit, { capture: true });
  };
}

// Pending is `isPending`, else whether the form's own action runs, which only
// a child of the form can read; React's status also reports an outer form's
// action to a form with none. Its submit buttons follow it.
function FormPending({
  children,
  hasAction,
  isPending,
  pendingRef,
}: {
  children: ReactNode;
  hasAction: boolean;
  isPending: boolean | undefined;
  pendingRef: RefObject<boolean>;
}) {
  const status = useFormStatus();
  const isSubmitting = isPending ?? (hasAction && status.pending);
  useLayoutEffect(() => {
    pendingRef.current = isSubmitting;
  }, [isSubmitting, pendingRef]);
  return (
    <FormPendingContext value={isSubmitting}>{children}</FormPendingContext>
  );
}

// A pending submit button turns into `type="button"`, so Enter in a form with
// one text field would submit again while the first submit runs. A layout
// effect of Form's own, since a child's runs before the form's ref attaches.
function useNoSubmitWhilePending(
  ref: RefObject<HTMLFormElement | null>,
): RefObject<boolean> {
  const pendingRef = useRef(false);
  useLayoutEffect(() => {
    const form = ref.current;
    return form ? blockSubmitsWhilePending(form, pendingRef) : undefined;
  }, [ref]);
  return pendingRef;
}

// Shows or reads out the form's invalid fields (see watchInvalid). Only Form
// passes `reader`.
function useWatchInvalid(
  ref: RefObject<HTMLFormElement | null>,
  { isEnabled = true, validationErrors }: FocusInvalidOptions,
  reader?: { isAria: boolean; regionRef: RefObject<HTMLElement | null> },
) {
  const watcherRef = useRef<ReturnType<typeof watchInvalid>>(undefined);
  const regionRef = reader?.regionRef;
  const isAria = reader?.isAria === true;
  useEffect(() => {
    const form = isEnabled || regionRef ? ref.current : null;
    const region = regionRef?.current ?? undefined;
    const watcher = form
      ? watchInvalid(form, { doesFocus: isEnabled, region })
      : undefined;
    const stopCommits =
      form && region && isAria
        ? readCommitErrors(form, region, () => watcher?.isAttempted() === true)
        : undefined;
    watcherRef.current = watcher;
    return () => {
      watcherRef.current = undefined;
      watcher?.stop();
      stopCommits?.();
    };
  }, [isAria, isEnabled, ref, regionRef]);
  // By content, so an inline object, new every render, doesn't re-arm.
  const errorsKey = JSON.stringify(validationErrors ?? null);
  useEffect(() => {
    watcherRef.current?.again();
  }, [errorsKey]);
  return watcherRef;
}
