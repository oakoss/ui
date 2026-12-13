import type { ValidationResult } from 'react-aria-components';

const validity = {
  badInput: false,
  customError: false,
  patternMismatch: false,
  rangeOverflow: false,
  rangeUnderflow: false,
  stepMismatch: false,
  tooLong: false,
  tooShort: false,
  typeMismatch: false,
  valid: true,
  valueMissing: false,
} satisfies ValidityState;

// A blank label is no label: as a required message it would mark the field
// invalid with nothing to read.
export function labelOr(label: string | undefined, fallback: string): string {
  return label === undefined || label.trim() === '' ? fallback : label;
}

// The result a native required input reports, for a field that reports its
// own; see components.md.
export function missingResult(
  isMissing: boolean,
  requiredLabel: string,
): ValidationResult {
  return {
    isInvalid: isMissing,
    validationDetails: {
      ...validity,
      valid: !isMissing,
      valueMissing: isMissing,
    },
    validationErrors: isMissing ? [requiredLabel] : [],
  };
}
