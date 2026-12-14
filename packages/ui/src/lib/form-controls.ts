// The form a field belongs to, from its first control's `form`, which follows
// the `form` attribute. Select's form control is a hidden `select`.
export function fieldForm(field: Element): HTMLFormElement | null {
  return (
    field.querySelector<HTMLInputElement | HTMLSelectElement>('input, select')
      ?.form ?? field.closest('form')
  );
}

// The form's controls, read through the prototype's getter, since a control
// named `elements` replaces the form's own property. See components.md.
export function formControls(form: HTMLFormElement): readonly unknown[] {
  const controls: unknown = Reflect.get(
    HTMLFormElement.prototype,
    'elements',
    form,
  );
  return isArrayLike(controls)
    ? Array.from({ length: controls.length }, (_, index) => controls[index])
    : [];
}

// A submit by a `formNoValidate` button, such as Save draft.
export function isUnvalidatedSubmit(event: Event): boolean {
  const submitter: unknown = Reflect.get(event, 'submitter');
  return (
    typeof submitter === 'object' &&
    submitter !== null &&
    'formNoValidate' in submitter &&
    submitter.formNoValidate === true
  );
}

function isArrayLike(value: unknown): value is ArrayLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'length' in value &&
    typeof value.length === 'number'
  );
}
