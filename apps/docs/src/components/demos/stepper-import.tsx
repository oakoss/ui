import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Stepper } from '@oakoss/ui/components/ui/navigation/stepper';
import { useEffect, useRef, useState } from 'react';

const steps = [
  { id: 'preview', label: 'Preview', text: 'We found 412 people.' },
  { id: 'review', label: 'Review', text: 'Three may already be in your tree.' },
  { id: 'import', label: 'Import', text: 'Nothing changes until you import.' },
];

export function StepperImport() {
  const [current, setCurrent] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasMovedRef = useRef(false);
  const step = steps[current];

  // Focus moves to the new step's heading, or a keyboard or screen reader
  // user would stay on a button that no longer says what's on the page.
  useEffect(() => {
    if (hasMovedRef.current) headingRef.current?.focus();
  }, [current]);

  function goTo(next: number) {
    hasMovedRef.current = true;
    setCurrent(next);
  }

  return (
    <div className="not-prose flex w-full flex-col gap-6">
      <Stepper
        aria-label="Family tree import"
        currentStep={step?.id ?? null}
        steps={steps.map(({ id, label }, index) => ({
          id,
          label,
          status: index < current ? 'complete' : 'upcoming',
          // Only finished steps lead anywhere.
          ...(index < current && { onPress: () => goTo(index) }),
        }))}
      />
      <section aria-labelledby="import-step" className="flex flex-col gap-4">
        <h3
          className="text-lg font-semibold outline-none"
          id="import-step"
          ref={headingRef}
          tabIndex={-1}
        >
          {step ? step.label : 'Import finished'}
        </h3>
        <p className="text-sm">{step?.text ?? 'Everyone is in your tree.'}</p>
        <Actions current={current} goTo={goTo} />
      </section>
    </div>
  );
}

function Actions({
  current,
  goTo,
}: {
  current: number;
  goTo: (step: number) => void;
}) {
  if (current === steps.length) {
    return (
      <Button className="self-start" onPress={() => goTo(0)} variant="outline">
        Start again
      </Button>
    );
  }
  return (
    <div className="flex gap-2">
      <Button onPress={() => goTo(current + 1)}>
        {current === steps.length - 1 ? 'Import' : 'Continue'}
      </Button>
      {current > 0 && (
        <Button onPress={() => goTo(current - 1)} variant="outline">
          Back
        </Button>
      )}
    </div>
  );
}
