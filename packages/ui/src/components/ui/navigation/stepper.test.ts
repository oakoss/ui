import { expect, test } from 'vitest';

import { Stepper, type StepperProps } from '#/components/ui/navigation/stepper';

type ImportSteps = StepperProps<'map' | 'review'>;

// Checked by typecheck: each @ts-expect-error fails the build if its line
// starts compiling.
test('steps need a name, and no step has to be current', () => {
  const steps: ImportSteps['steps'] = [
    { id: 'map', label: 'Map' },
    { id: 'review', label: 'Review' },
  ];
  const valid: ImportSteps[] = [
    { 'aria-label': 'Import', currentStep: 'map', steps },
    { 'aria-labelledby': 'import', currentStep: null, steps },
  ];
  // @ts-expect-error the steps need a name to say what they're for
  const unnamed: ImportSteps = { currentStep: 'map', steps };
  expect([...valid, unnamed]).toHaveLength(3);
});

// Never called: only its types matter.
function misspelled() {
  return Stepper({
    'aria-label': 'Import',
    // @ts-expect-error it would leave no step current
    currentStep: 'mpa',
    steps: [{ id: 'map', label: 'Map' }],
  });
}

test('a misspelled current step is caught from the steps alone', () => {
  expect(misspelled).toBeTypeOf('function');
});
