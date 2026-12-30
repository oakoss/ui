import { PartialDateField } from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';

export function PartialDateFieldLimits() {
  return (
    <PartialDateField
      className="not-prose w-full max-w-sm"
      label="Date of the census"
      maxValue={{ year: 1950 }}
      minPrecision="month"
      minValue={{ month: 8, year: 1790 }}
      validationBehavior="aria"
    />
  );
}
