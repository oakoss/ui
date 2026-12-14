// The form a field belongs to, from its first control's `form`, which follows
// the `form` attribute; the field may be the control. Select's form control is
// a hidden `select`.
export function fieldForm(field: Element): HTMLFormElement | null {
  const controls = 'input, select, textarea';
  const control = field.matches(controls)
    ? field
    : field.querySelector(controls);
  const form: unknown = control && Reflect.get(control, 'form');
  return isForm(form) ? form : field.closest('form');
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

// How each Form reads whether its submit is running.
const pendingReaders = new WeakMap<HTMLFormElement, () => boolean>();

// Whether focus is on the field or inside it, in its document or shadow root.
export function hasFocusWithin(field: Element | null): boolean {
  const root = field?.getRootNode();
  const active = root && 'activeElement' in root ? root.activeElement : null;
  return isNode(active) && field?.contains(active) === true;
}

export function isDocumentOrShadow(node: Node): node is Document | ShadowRoot {
  return (
    node.nodeType === Node.DOCUMENT_NODE ||
    node.nodeType === Node.DOCUMENT_FRAGMENT_NODE
  );
}

// Whether Form reports the form's submit as running, so it blocks another.
// Only Form reports, so in any other form a submit is never blocked.
export function isFormPending(form: HTMLFormElement): boolean {
  return pendingReaders.get(form)?.() ?? false;
}

// Duck-typed, since `instanceof` fails for an element from another window.
export function isHTMLElement(value: unknown): value is HTMLElement {
  return (
    typeof value === 'object' &&
    value !== null &&
    'dataset' in value &&
    'focus' in value
  );
}

// By shape, since a node in an iframe has that window's Node.
export function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && 'nodeType' in value;
}

const modifiers = new Set(['Alt', 'Control', 'Meta', 'Shift']);

// A modifier key alone, which a screen reader's commands send too, so it
// doesn't count as the user acting on the form.
export function isModifierPress(event: Event): boolean {
  return modifiers.has(String(Reflect.get(event, 'key')));
}

// Whether an event is an attempt to submit its form: any `invalid`, or a
// submit that isn't a `formNoValidate` one (Save draft) or one Form blocks.
export function isSubmitAttempt(event: Event): boolean {
  if (event.type === 'invalid') return true;
  const form = event.target;
  if (event.type !== 'submit' || !isForm(form)) return false;
  return !isUnvalidatedSubmit(event) && !isFormPending(form);
}

// Registers how Form reads its pending state; returns the release.
export function reportFormPending(
  form: HTMLFormElement,
  isPending: () => boolean,
): () => void {
  pendingReaders.set(form, isPending);
  return () => {
    if (pendingReaders.get(form) === isPending) pendingReaders.delete(form);
  };
}

function isArrayLike(value: unknown): value is ArrayLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'length' in value &&
    typeof value.length === 'number'
  );
}

function isForm(value: unknown): value is HTMLFormElement {
  return (
    typeof value === 'object' &&
    value !== null &&
    'elements' in value &&
    'requestSubmit' in value
  );
}

function isUnvalidatedSubmit(event: Event): boolean {
  const submitter: unknown = Reflect.get(event, 'submitter');
  return (
    typeof submitter === 'object' &&
    submitter !== null &&
    'formNoValidate' in submitter &&
    submitter.formNoValidate === true
  );
}
