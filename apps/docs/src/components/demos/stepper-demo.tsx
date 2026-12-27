import { Stepper } from '@oakoss/ui/components/ui/navigation/stepper';

export function StepperDemo() {
  return (
    <Stepper
      aria-label="Import"
      className="not-prose"
      currentStep="review"
      steps={[
        { id: 'upload', label: 'Upload' },
        { description: '412 people found', id: 'preview', label: 'Preview' },
        { description: '3 need review', id: 'review', label: 'Review' },
        { id: 'import', label: 'Import' },
      ]}
    />
  );
}
