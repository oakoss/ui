import {
  createContext,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useEffect,
} from 'react';
import { useObjectRef } from 'react-aria';
import {
  CheckboxGroup as AriaCheckboxGroup,
  type CheckboxGroupProps as AriaCheckboxGroupProps,
  CheckboxButton,
  CheckboxField,
  type CheckboxFieldProps,
  CheckboxGroupContext,
  CheckboxGroupStateContext,
  FormContext,
  useSlottedContext,
} from 'react-aria-components';

import { CheckboxIndicator } from '#/components/ui/inputs/checkbox';
import {
  FieldDescription,
  fieldLayout,
  type FieldMessages,
  requiredMessage,
} from '#/components/ui/inputs/field';
import {
  labelOr,
  missingResult,
} from '#/components/ui/inputs/report-value-missing';
import {
  type ErrorTiming,
  useErrorGate,
  useMissingOnSubmit,
} from '#/hooks/use-field-validation';
import { cn, cx } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

export type CheckboxGroupItemProps = {
  children?: ReactNode;
  description?: ReactNode;
} & Omit<CheckboxFieldProps, 'children'>;

export type CheckboxGroupProps = {
  children?: ReactNode;
  errorTiming?: ErrorTiming;
  orientation?: 'horizontal' | 'vertical';
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
  // A 44px hit area around each box; turn it off where options sit closer
  // than that, or neighbors take each other's clicks.
  targetSize?: boolean;
  // Cards make each whole option the click target.
  variant?: 'card' | 'default';
} & FieldMessages &
  Omit<AriaCheckboxGroupProps, 'children'>;

const defaultRequiredLabel = 'Select at least one option.';

const GroupContext = createContext<{
  targetSize: boolean;
  variant: 'card' | 'default';
}>({ targetSize: true, variant: 'default' });

export function CheckboxGroup({
  children,
  className,
  description,
  errorMessage,
  errors,
  errorTiming,
  label,
  orientation = 'vertical',
  ref,
  requiredLabel: requiredLabelProp,
  targetSize = true,
  variant = 'default',
  ...props
}: CheckboxGroupProps) {
  const groupRef = useObjectRef(ref);
  const requiredLabel = labelOr(requiredLabelProp, defaultRequiredLabel);
  const gated = { ...props, ...useGroupGate(groupRef, props, errorTiming) };
  return (
    <AriaCheckboxGroup
      {...gated}
      className={cx('group/checkbox-group flex flex-col gap-2', className)}
      data-orientation={orientation}
      data-slot="checkbox-group"
      data-variant={variant}
      ref={groupRef}
    >
      {fieldLayout(
        <>
          <ReportValueMissing
            groupRef={groupRef}
            requiredLabel={requiredLabel}
            slot={props.slot}
            validationBehavior={props.validationBehavior}
          />
          <Options targetSize={targetSize} variant={variant}>
            {children}
          </Options>
        </>,
        {
          description,
          errorMessage: errorMessage ?? requiredMessage(errors, requiredLabel),
          errors,
          label,
        },
        { isGroup: true },
      )}
    </AriaCheckboxGroup>
  );
}

// Under aria validation, reports the valueMissing a native box would, after a
// submit attempt that found the group empty; native boxes report their own.
// See components.md.
function ReportValueMissing({
  groupRef,
  requiredLabel,
  slot,
  validationBehavior,
}: {
  groupRef: RefObject<HTMLDivElement | null>;
  requiredLabel: string;
  slot: AriaCheckboxGroupProps['slot'];
  validationBehavior: AriaCheckboxGroupProps['validationBehavior'];
}) {
  const state = use(CheckboxGroupStateContext);
  const behavior = useBehavior({ slot, validationBehavior });
  // React Aria's isRequired holds only while nothing is checked.
  const isEmpty =
    state?.isRequired === true && !state.isDisabled && !state.isReadOnly;
  const isMissingOnSubmit = useMissingOnSubmit(groupRef, isEmpty);
  const isMissing = behavior === 'aria' && isMissingOnSubmit;
  useEffect(() => {
    state?.setInvalid(reportKey, missingResult(isMissing, requiredLabel));
  });
  return null;
}

const reportKey = '@oakoss/ui:value-missing';

// Resolved as React Aria does: prop, then context, then Form.
function useBehavior({
  slot,
  validationBehavior,
}: {
  slot?: AriaCheckboxGroupProps['slot'];
  validationBehavior?: AriaCheckboxGroupProps['validationBehavior'];
}) {
  const context = useSlottedContext(CheckboxGroupContext, slot);
  const form = useSlottedContext(FormContext);
  return (
    validationBehavior ??
    context?.validationBehavior ??
    form?.validationBehavior ??
    'native'
  );
}

// A context's isInvalid or name counts as in useFieldRequirement's `gated`.
function useGroupGate(
  groupRef: RefObject<HTMLDivElement | null>,
  props: AriaCheckboxGroupProps,
  timing: ErrorTiming | undefined,
) {
  const isAria = useBehavior(props) === 'aria';
  const context = useSlottedContext(CheckboxGroupContext, props.slot);
  const own = {
    isInvalid: props.isInvalid ?? context?.isInvalid,
    name: props.name ?? context?.name,
    onChange: props.onChange,
  };
  return useErrorGate(groupRef, own, { commitOn: 'change', isAria, timing });
}

const cardStyles =
  'relative rounded-lg border border-input p-4 transition-colors has-data-focus-visible:outline-(length:--ring-width) has-data-focus-visible:outline-offset-2 has-data-focus-visible:outline-ring has-data-focus-visible:outline-solid selected:border-primary disabled:opacity-50 forced-colors:selected:border-[Highlight]';

export function CheckboxGroupItem({
  children,
  className,
  description,
  ...props
}: CheckboxGroupItemProps) {
  const { targetSize, variant } = use(GroupContext);
  const isCard = variant === 'card';
  return (
    <CheckboxField
      {...props}
      className={cx(isCard ? cardStyles : 'flex flex-col gap-1', className)}
      data-slot="checkbox-group-item-field"
    >
      <CheckboxButton
        className={cn(
          'flex min-h-6 w-fit items-center gap-2 text-sm leading-snug font-medium text-foreground select-none disabled:cursor-not-allowed',
          // The card's label stretches over it, so the whole card toggles.
          isCard
            ? 'w-full after:absolute after:inset-0 after:rounded-lg'
            : 'disabled:opacity-50',
        )}
        data-slot="checkbox-group-item"
      >
        {(state) => (
          <>
            <CheckboxIndicator
              isCard={isCard}
              state={state}
              targetSize={targetSize && !isCard}
            />
            {children}
          </>
        )}
      </CheckboxButton>
      {isEmptyNode(description) ? null : (
        <FieldDescription
          className={cn(
            'ms-6',
            // Links in a card's description sit above the stretched label.
            isCard && '[&_:is(a,button)]:relative [&_:is(a,button)]:z-10',
          )}
        >
          {description}
        </FieldDescription>
      )}
    </CheckboxField>
  );
}

function Options({
  children,
  targetSize,
  variant,
}: {
  children: ReactNode;
  targetSize: boolean;
  variant: 'card' | 'default';
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 group-orientation-horizontal/checkbox-group:flex-row group-orientation-horizontal/checkbox-group:flex-wrap',
        // Rows 44px apart, and options in a row past a box's 14px reach, so
        // the boxes' hit areas don't take a neighbor's clicks.
        targetSize && variant === 'default' && 'gap-x-4 gap-y-5',
      )}
    >
      <GroupContext value={{ targetSize, variant }}>{children}</GroupContext>
    </div>
  );
}
