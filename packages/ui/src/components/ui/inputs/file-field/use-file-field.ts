import {
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  type TextFieldProps as AriaTextFieldProps,
  useLocale,
} from 'react-aria-components';

import type { FieldMessages } from '#/components/ui/inputs/field';

import {
  requiredFields,
  useRequiredValue,
} from '#/components/ui/inputs/report-value-missing';
import { type ErrorTiming, fieldForm } from '#/hooks/use-field-validation';
import { announce } from '#/lib/announce';

import {
  countOf,
  formatSize,
  type Limits,
  type Picked,
  type RefusedFile,
  sortFiles,
} from './file-field-core';
import {
  type FileFieldMessages,
  type FileItemProps,
  useFileFieldStrings,
} from './file-item';

export type FileFieldProps = {
  // Extensions (`.ged`) and MIME types (`image/*`), checked here too, since a
  // drop or a phone's picker can get past the browser's own filter.
  acceptedFileTypes?: readonly string[] | undefined;
  // Keeps the files already chosen and adds to them.
  allowsMultiple?: boolean | undefined;
  errorTiming?: ErrorTiming;
  maxFiles?: number | undefined;
  // In bytes.
  maxFileSize?: number | undefined;
  messages?: Partial<FileFieldMessages> | undefined;
  onRefuse?: ((refused: RefusedFile[]) => void) | undefined;
  ref?: Ref<HTMLDivElement>;
  // Draws a chosen file's row, for progress or an error of the app's own.
  renderItem?: ((item: FileItemProps) => ReactNode) | undefined;
  requiredLabel?: string;
} & FieldMessages &
  FilesProps &
  Pick<
    AriaTextFieldProps,
    | 'aria-describedby'
    | 'aria-label'
    | 'aria-labelledby'
    | 'className'
    | 'form'
    | 'id'
    | 'isDisabled'
    | 'isInvalid'
    | 'isRequired'
    | 'name'
    | 'style'
    | 'validationBehavior'
  >;

type Files = ReturnType<typeof useFiles>;

type FilesProps = {
  defaultValue?: readonly File[] | undefined;
  onChange?: ((files: File[]) => void) | undefined;
  value?: readonly File[] | undefined;
};

type PickerOptions = {
  files: Files;
  // Files kept when more are picked.
  isAdding: boolean;
  limits: Limits;
  onRefuse: FileFieldProps['onRefuse'];
  strings: FileFieldMessages;
};

// The chosen files, and the props for React Aria's TextField, whose value is
// how many there are.
export function useFileField({
  acceptedFileTypes,
  allowsMultiple = false,
  defaultValue,
  maxFiles = Infinity,
  maxFileSize = Infinity,
  messages,
  onChange,
  onRefuse,
  value,
  ...props
}: Omit<FileFieldProps, 'className' | 'renderItem'>) {
  const strings = useFileFieldStrings(messages);
  const own: { onChange?: (count: string) => void } & typeof props = props;
  const required = useRequiredValue(requiredFields.file, own);
  const { onChange: markChanged, ...fieldProps } = required.props;
  const files = useFiles({ defaultValue, onChange, value }, (next) => {
    markChanged(countOf(next));
  });
  const limits = {
    acceptedFileTypes,
    maxFiles: allowsMultiple ? maxFiles : 1,
    maxFileSize,
  };
  const { clear, ...picker } = usePicker({
    files,
    isAdding: allowsMultiple,
    limits,
    onRefuse,
    strings,
  });
  const resets = useFormReset(required.fieldProps.ref, () => {
    clear();
    files.reset();
  });
  return {
    ...picker,
    commits: files.commits,
    fieldProps: {
      ...fieldProps,
      ...required.fieldProps,
      value: countOf(files.value),
    },
    files: files.value,
    messages: required.messages,
    resets,
    strings,
  };
}

// `onCommit` runs before onChange, as the field's error timing needs.
// `current` is for a drop, whose files are read after it lands.
function useFiles(
  { defaultValue = [], onChange, value }: FilesProps,
  onCommit: (files: File[]) => void,
) {
  const [own, setOwn] = useState(defaultValue);
  const [commits, setCommits] = useState(0);
  const files = value ?? own;
  const initialRef = useRef(files);
  const latestRef = useRef(files);
  // After every render, since an app that turns a change down keeps the same
  // value.
  useLayoutEffect(() => {
    latestRef.current = files;
  });
  const replace = (next: File[]) => {
    latestRef.current = next;
    setOwn(next);
    onChange?.(next);
  };
  return {
    commit: (next: File[]) => {
      onCommit(next);
      setCommits((count) => count + 1);
      replace(next);
    },
    commits,
    current: () => latestRef.current,
    reset: () => {
      replace([...initialRef.current]);
    },
    value: files,
  };
}

// Runs once a reset of the field's form is over, when the browser has emptied
// its inputs, and counts them. The form is read at each reset, since `form`
// can change. React Aria's own reset reports only a changed value.
function useFormReset(
  ref: RefObject<HTMLElement | null>,
  onReset: () => void,
): number {
  const [resets, setResets] = useState(0);
  const reset = useEffectEvent(() => {
    onReset();
    setResets((count) => count + 1);
  });
  useEffect(() => {
    const root = ref.current?.getRootNode() ?? document;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const listen = (event: Event) => {
      if (!ref.current || event.target !== fieldForm(ref.current)) return;
      timer = setTimeout(() => {
        if (!event.defaultPrevented) reset();
      }, 0);
    };
    // Captured, since a form can stop its reset event and is still emptied.
    root.addEventListener('reset', listen, { capture: true });
    return () => {
      clearTimeout(timer);
      root.removeEventListener('reset', listen, true);
    };
  }, [ref]);
  return resets;
}

// Takes picked files in and removes chosen ones. What it refused, and why,
// stays shown until the next change.
function usePicker({
  files,
  isAdding,
  limits,
  onRefuse,
  strings,
}: PickerOptions) {
  const { locale } = useLocale();
  const [refusals, setRefusals] = useState<readonly string[]>([]);
  const explain = ({ name, reason }: RefusedFile) => {
    if (reason === 'type') return strings.wrongTypeLabel(name);
    if (reason === 'count') return strings.tooManyLabel(limits.maxFiles);
    return strings.tooLargeLabel(name, formatSize(limits.maxFileSize, locale));
  };
  const pick = (picked: Picked) => {
    // The picker was canceled, or text was dropped.
    if (picked.files.length === 0 && picked.folders.length === 0) return;
    const kept = isAdding ? files.current() : [];
    const room = limits.maxFiles - kept.length;
    const { accepted, refused } = sortFiles(picked, room, limits);
    const reasons = [...new Set(refused.map((file) => explain(file)))];
    setRefusals(reasons);
    if (accepted.length > 0) {
      files.commit([...kept, ...accepted]);
      announce(strings.addedLabel(accepted.length));
    }
    if (refused.length === 0) return;
    announce(reasons.join(' '));
    onRefuse?.(refused);
  };
  const remove = (file: File) => {
    setRefusals([]);
    files.commit(files.current().filter((each) => each !== file));
    announce(strings.removedLabel(file.name));
  };
  const clear = () => {
    setRefusals([]);
  };
  return { clear, pick, refusals, remove };
}
