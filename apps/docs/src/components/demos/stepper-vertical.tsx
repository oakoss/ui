import { Stepper } from '@oakoss/ui/components/ui/navigation/stepper';

export function StepperVertical() {
  return (
    <Stepper
      aria-label="Import progress"
      className="not-prose"
      currentStep="import"
      orientation="vertical"
      steps={[
        { id: 'upload', label: 'Upload' },
        {
          description: '3 people were left out',
          id: 'review',
          label: 'Review',
          status: 'error',
        },
        {
          description: '280 of 412 people',
          id: 'import',
          label: 'Import',
          status: 'working',
        },
        { id: 'photos', isOptional: true, label: 'Add photos' },
      ]}
    />
  );
}
