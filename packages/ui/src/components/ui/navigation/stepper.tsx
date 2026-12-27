import { type ComponentProps, type ReactNode, useId } from 'react';
import { Button as AriaButton, Link as AriaLink } from 'react-aria-components';
import { tv, type VariantProps } from 'tailwind-variants/lite';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { cn } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

export type StepperMessages = {
  complete: string;
  current: string;
  error: string;
  optional: string;
  // Shown in place of the list where the steps don't fit.
  position: (step: number, count: number) => string;
  // The same while no step is current.
  summary: (completed: number, count: number) => string;
  upcoming: string;
  working: string;
};

export type StepperProps<Id extends string = string> = {
  // The step the reader is on, or null for none, as once all are done.
  currentStep: NoInfer<Id> | null;
  messages?: Partial<StepperMessages> | undefined;
  orientation?: 'horizontal' | 'vertical' | undefined;
  steps: readonly StepperStep<Id>[];
} & Omit<
  ComponentProps<'div'>,
  'aria-label' | 'aria-labelledby' | 'children' | 'role'
> &
  StepperName;

export type StepperStatus = 'complete' | 'error' | 'upcoming' | 'working';

export type StepperStep<Id extends string = string> = {
  // A line under the label, such as "3 need review".
  description?: ReactNode;
  // Makes the step a link while it isn't the current one.
  href?: string | undefined;
  id: Id;
  isOptional?: boolean | undefined;
  label: ReactNode;
  // Makes the step a button, or runs as its link is followed.
  onPress?: (() => void) | undefined;
  // Without one, the steps before the current one are complete.
  status?: StepperStatus | undefined;
};

type Layout = NonNullable<VariantProps<typeof listStyles>['layout']>;

type ResolvedStep = { isCurrent: boolean; number: number } & StepperStep;

type StepperName =
  | { 'aria-label': string; 'aria-labelledby'?: string | undefined }
  | { 'aria-label'?: string | undefined; 'aria-labelledby': string };

const defaultMessages: StepperMessages = {
  complete: 'Completed',
  current: 'Current',
  error: 'Needs attention',
  optional: 'Optional',
  position: (step, count) => `Step ${String(step)} of ${String(count)}`,
  summary: (completed, count) =>
    `${String(completed)} of ${String(count)} steps completed`,
  upcoming: 'Not started',
  working: 'In progress',
};

declare global {
  interface OakossUiStrings {
    stepper: StepperMessages;
  }
}

// The more steps, the wider the stepper has to be to list them.
const listStyles = tv({
  base: 'flex text-sm',
  variants: {
    layout: {
      few: 'hidden @sm:flex',
      many: 'hidden @5xl:flex',
      several: 'hidden @3xl:flex',
      some: 'hidden @xl:flex',
      vertical: 'flex-col',
    },
  },
});

const compactStyles = tv({
  base: 'flex items-start gap-3 text-sm',
  variants: {
    layout: {
      few: '@sm:hidden',
      many: '@5xl:hidden',
      several: '@3xl:hidden',
      some: '@xl:hidden',
      vertical: '',
    },
  },
});

const markerStyles = tv({
  base: "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold tabular-nums [&_svg:not([class*='size-'])]:size-4",
  variants: {
    // A ring, since forced colors and a theme of grays leave little else.
    isCurrent: {
      false: '',
      true: 'outline-2 outline-offset-2 outline-primary',
    },
    look: {
      complete:
        'border-primary bg-primary text-primary-foreground [print-color-adjust:exact]',
      current: 'border-primary text-foreground',
      error: 'border-destructive-text text-destructive-text',
      upcoming: 'border-input text-muted-foreground',
      working: 'border-primary-text text-primary-text',
    },
  },
});

// Where the reader is in a task whose steps the app moves through.
export function Stepper<Id extends string>({
  className,
  currentStep,
  messages,
  orientation = 'horizontal',
  steps,
  ...props
}: StepperProps<Id>) {
  const text = useStrings('stepper', defaultMessages, messages);
  const resolved = resolveSteps(steps, currentStep);
  const isVertical = orientation === 'vertical';
  const layout = isVertical ? 'vertical' : layoutOf(steps.length);
  return (
    <div
      data-slot="stepper"
      {...props}
      className={cn(
        'grid w-full min-w-0 grid-cols-[minmax(0,auto)]',
        className,
      )}
      data-orientation={orientation}
      role="group"
    >
      {/* Its content can't size a container, so in a parent that shrinks to
          fit it takes this width, or less where the grid can't give it. */}
      <div
        className={cn(
          'min-w-0',
          !isVertical && '@container [contain-intrinsic-inline-size:20rem]',
        )}
      >
        <StepList layout={layout} steps={resolved} text={text} />
        {!isVertical && (
          <Compact layout={layout} steps={resolved} text={text} />
        )}
      </div>
    </div>
  );
}

function Compact({
  layout,
  steps,
  text,
}: {
  layout: Layout;
  steps: ResolvedStep[];
  text: StepperMessages;
}) {
  const current = steps.find((step) => step.isCurrent);
  const completed = steps.filter((step) => step.status === 'complete').length;
  return (
    <div className={cn(compactStyles({ layout }))} data-slot="stepper-compact">
      {current ? (
        <>
          <StepMarker step={current} />
          <div className="min-w-0 flex-1 wrap-break-word">
            <p className="text-muted-foreground">
              {text.position(current.number, steps.length)}
            </p>
            <p className="font-semibold">
              <StatusText step={current} text={text} />
              {current.label}
            </p>
            <StepNotes step={current} text={text} />
          </div>
        </>
      ) : (
        <p className="font-semibold">{text.summary(completed, steps.length)}</p>
      )}
    </div>
  );
}

function hasNotes({ description, isOptional = false }: StepperStep) {
  return isOptional || !isEmptyNode(description);
}

function layoutOf(count: number): Layout {
  if (count <= 3) return 'few';
  if (count <= 5) return 'some';
  return count <= 7 ? 'several' : 'many';
}

function resolveSteps(
  steps: readonly StepperStep[],
  currentStep: null | string,
): ResolvedStep[] {
  const currentIndex = steps.findIndex((step) => step.id === currentStep);
  return steps.map((step, index) => {
    const isCurrent = index === currentIndex;
    const implied = index < currentIndex ? 'complete' : 'upcoming';
    const status = step.status ?? implied;
    return {
      ...step,
      isCurrent,
      number: index + 1,
      // The step the reader is on has started, whatever its status.
      status: isCurrent && status === 'upcoming' ? undefined : status,
    };
  });
}

// Said before the step's name, where the marker shows it.
function Spoken({ children }: { children: string }) {
  return <span className="sr-only">{children}: </span>;
}

function StatusText({
  step,
  text,
}: {
  step: ResolvedStep;
  text: StepperMessages;
}) {
  if (step.status === undefined) return null;
  return <Spoken>{text[step.status]}</Spoken>;
}

function Step({
  isVertical,
  step,
  text,
}: {
  isVertical: boolean;
  step: ResolvedStep;
  text: StepperMessages;
}) {
  const notesId = useId();
  return (
    <li
      aria-current={step.isCurrent ? 'step' : undefined}
      className={cn(
        'group/step flex min-w-0 break-inside-avoid',
        isVertical ? 'gap-3' : 'flex-1 flex-col gap-2',
      )}
      data-slot="stepper-step"
      data-status={step.status}
    >
      <span
        aria-hidden
        className={cn(
          'flex shrink-0 items-center gap-2 after:flex-1 group-last/step:after:hidden',
          isVertical
            ? 'flex-col pb-2 after:border-s-2'
            : 'pe-2 after:border-t-2',
          step.status === 'complete'
            ? 'after:border-primary'
            : 'after:border-input',
        )}
      >
        <StepMarker step={step} />
      </span>
      <div
        className={cn(
          'min-w-0 wrap-break-word',
          isVertical ? 'flex-1 pt-1 pb-8 group-last/step:pb-0' : 'pe-3',
        )}
      >
        <StepLabel notesId={notesId} step={step} text={text} />
        <StepNotes id={notesId} step={step} text={text} />
      </div>
    </li>
  );
}

function StepLabel({
  notesId,
  step,
  text,
}: {
  notesId: string;
  step: ResolvedStep;
  text: StepperMessages;
}) {
  return (
    <div
      className={cn(
        step.isCurrent ? 'font-semibold' : 'font-medium',
        step.status === 'upcoming' && 'text-muted-foreground',
      )}
    >
      <StepTarget notesId={notesId} step={step}>
        {step.isCurrent && <Spoken>{text.current}</Spoken>}
        <StatusText step={step} text={text} />
        {step.label}
      </StepTarget>
    </div>
  );
}

// Safari drops the list role from a list without markers, so it's set.
function StepList({
  layout,
  steps,
  text,
}: {
  layout: Layout;
  steps: ResolvedStep[];
  text: StepperMessages;
}) {
  return (
    <ol
      className={cn(listStyles({ layout }))}
      data-slot="stepper-list"
      role="list"
    >
      {steps.map((step) => (
        <Step
          isVertical={layout === 'vertical'}
          key={step.id}
          step={step}
          text={text}
        />
      ))}
    </ol>
  );
}

function StepMarker({ step }: { step: ResolvedStep }) {
  const icons = {
    complete: <Icon.Check />,
    error: <Icon.TriangleAlert />,
    upcoming: step.number,
    working: <Icon.Loader className="animate-spin" />,
  };
  return (
    <span
      aria-hidden
      className={cn(
        markerStyles({
          isCurrent: step.isCurrent,
          look: step.status ?? 'current',
        }),
      )}
      data-slot="stepper-marker"
    >
      {step.status ? icons[step.status] : step.number}
    </span>
  );
}

function StepNotes({
  id,
  step,
  text,
}: {
  id?: string;
  step: ResolvedStep;
  text: StepperMessages;
}) {
  if (!hasNotes(step)) return null;
  return (
    <div className="text-muted-foreground" id={id}>
      {step.isOptional === true ? <p>{text.optional}</p> : null}
      {!isEmptyNode(step.description) && <p>{step.description}</p>}
    </div>
  );
}

// The outline shows only on keyboard focus: one at rest, which forced colors
// paint, would box every finished step.
const linkStyles =
  'rounded-xs outline-none transition-colors focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid';

const targetStyles = cn(
  linkStyles,
  'relative after:absolute after:top-1/2 after:left-1/2 after:size-full after:min-h-11 after:min-w-11 after:-translate-1/2',
  'inline-block max-w-full cursor-pointer text-start underline-offset-4 hover:underline',
);

// The current step is where the reader already is, so it goes nowhere.
function StepTarget({
  children,
  notesId,
  step,
}: {
  children: ReactNode;
  notesId: string;
  step: ResolvedStep;
}) {
  const { href, isCurrent, onPress } = step;
  if (isCurrent || (href === undefined && onPress === undefined)) {
    return children;
  }
  const shared = {
    className: targetStyles,
    'data-slot': 'stepper-target',
    ...(hasNotes(step) && { 'aria-describedby': notesId }),
    ...(onPress && { onPress: () => onPress() }),
  };
  return href === undefined ? (
    <AriaButton {...shared}>{children}</AriaButton>
  ) : (
    <AriaLink {...shared} href={href}>
      {children}
    </AriaLink>
  );
}
