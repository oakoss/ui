import {
  type ComponentProps,
  type ReactNode,
  type Ref,
  type RefObject,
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
import { useAnnounceErrors } from '#/hooks/use-announce-errors';
import { type ErrorTiming, ErrorTimingContext } from '#/hooks/use-error-timing';
import { useFocusInvalid } from '#/hooks/use-focus-invalid';
import { cn } from '#/lib/cx';
import { isFormPending, reportFormPending } from '#/lib/form-controls';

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
  ref,
  validationErrors,
  ...props
}: FormProps) {
  // The hooks hold their own ref, so a function ref that changes every render
  // doesn't restart them between a submit and its errors.
  const formRef = useRef<HTMLFormElement>(null);
  const mergedRef = useMemo(() => mergeRefs(formRef, ref), [ref]);
  const pendingRef = useRef(false);
  const regionRef = useRef<HTMLDivElement>(null);
  useFocusInvalid(formRef, { isEnabled: focusInvalid, validationErrors });
  useAnnounceErrors(formRef, regionRef, {
    doesFocusInvalid: focusInvalid,
    isEnabled: props.validationBehavior === 'aria',
  });
  useNoSubmitWhilePending(formRef, pendingRef);
  return (
    <AriaForm
      data-slot="form"
      {...props}
      className={cn('flex flex-col gap-6', className)}
      ref={mergedRef}
      validationErrors={validationErrors}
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
  pendingRef: RefObject<boolean>,
) {
  useLayoutEffect(() => {
    const form = ref.current;
    return form ? blockSubmitsWhilePending(form, pendingRef) : undefined;
  }, [pendingRef, ref]);
}
