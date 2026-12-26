import {
  type ClipboardEvent,
  Fragment,
  type ReactNode,
  type RefObject,
  useId,
  useLayoutEffect,
  useRef,
} from 'react';
import {
  Input as AriaInput,
  TextField as AriaTextField,
  FieldErrorContext,
  FileTrigger,
  GroupContext,
  InputContext,
  type InputProps,
  LabelContext,
  Provider,
  TextAreaContext,
  TextContext,
  useDrop,
  useSlottedContext,
} from 'react-aria-components';

import * as Icon from '#/components/icons';
import { Button } from '#/components/ui/inputs/button';
import { fieldLayout } from '#/components/ui/inputs/field';
import { cn, cx, defined } from '#/lib/cx';

import { idOf, type Picked, pickerTypes, readDrop } from './file-field-core';
import {
  type FileFieldMessages,
  FileItem,
  type FileItemProps,
  FileList,
} from './file-item';
import { type FileFieldProps, useFileField } from './use-file-field';

export type { RefusedFile } from './file-field-core';
export {
  type FileFieldMessages,
  FileItem,
  type FileItemProps,
  FileList,
} from './file-item';
export type { FileFieldProps } from './use-file-field';

type ChooserProps = {
  accept: readonly string[] | undefined;
  allowsMultiple: boolean;
  onPick: (picked: Picked) => void;
  strings: FileFieldMessages;
};

// React Aria's TextField gives the label, messages and validation. Its value
// is how many files there are, in a hidden input; the files themselves reach
// the form through an input of their own.
export function FileField({
  className,
  renderItem = renderFileItem,
  ...props
}: FileFieldProps) {
  const field = useFileField(props);
  return (
    <AriaTextField
      {...field.fieldProps}
      className={cx('group/file-field flex flex-col gap-2', className)}
      data-slot="file-field"
    >
      {fieldLayout(
        <>
          <Chooser
            accept={props.acceptedFileTypes}
            allowsMultiple={props.allowsMultiple === true}
            commits={field.commits}
            onPick={field.pick}
            strings={field.strings}
          />
          <FormFiles
            files={field.files}
            form={props.form}
            name={props.name}
            resets={field.resets}
          />
          <Refusals messages={field.refusals} />
          <ChosenFiles
            files={field.files}
            isDisabled={props.isDisabled}
            onRemove={field.remove}
            removeLabel={field.strings.removeLabel}
            renderItem={renderItem}
          />
        </>,
        field.messages,
        { isGroup: true },
      )}
    </AriaTextField>
  );
}

// Named by the field's label and its own, and described as an input would be.
function ChooseButton({
  buttonRef,
  input,
  label,
  requiredHint,
}: {
  buttonRef: RefObject<HTMLButtonElement | null>;
  input: InputProps | null | undefined;
  label: string;
  requiredHint: string;
}) {
  const buttonId = useId();
  const requiredId = useId();
  const isRequired =
    input?.required === true || input?.['aria-required'] === true;
  const describedBy = [
    input?.['aria-describedby'],
    isRequired ? requiredId : undefined,
  ].filter((id) => id !== undefined);
  return (
    <>
      <Button
        aria-describedby={describedBy.join(' ')}
        aria-labelledby={`${input?.['aria-labelledby'] ?? input?.id ?? ''} ${buttonId}`}
        data-slot="file-field-button"
        id={buttonId}
        intent="neutral"
        isDisabled={input?.disabled === true}
        ref={buttonRef}
        variant="outline"
      >
        <Icon.Upload data-icon="inline-start" />
        {label}
      </Button>
      {isRequired ? (
        <span hidden id={requiredId}>
          {requiredHint}
        </span>
      ) : null}
    </>
  );
}

// The button, in an area that takes drops and pastes. A touch screen has
// nothing to drop, so only the button shows there. React Aria's DropZone would
// add a hidden button to tab through, and take each paste a second time.
function Chooser({ commits, ...props }: { commits: number } & ChooserProps) {
  const { allowsMultiple, onPick, strings } = props;
  const zoneRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const input = useSlottedContext(InputContext);
  const isDisabled = input?.disabled === true;
  const { dropProps, isDropTarget } = useDrop({
    // A keyboard drag, whose types are a plain Set, never carries files.
    getDropOperation: (types) => (types instanceof Set ? 'cancel' : 'copy'),
    isDisabled,
    onDrop: ({ items }) => {
      void readDrop(items).then(onPick);
    },
    ref: zoneRef,
  });
  const paste = (event: ClipboardEvent) => {
    const files = [...event.clipboardData.files];
    if (isDisabled || files.length === 0) return;
    event.preventDefault();
    onPick({ files, folders: [] });
  };
  return (
    <div
      {...dropProps}
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border border-dashed border-input p-4 text-sm transition-colors group-data-invalid/file-field:border-destructive-text data-drop-target:border-primary data-drop-target:bg-primary-subtle forced-colors:data-drop-target:border-[Highlight] pointer-coarse:border-0 pointer-coarse:p-0',
      )}
      data-drop-target={isDropTarget || undefined}
      data-slot="file-field-drop-zone"
      onPaste={paste}
      ref={zoneRef}
    >
      <ValueInput buttonRef={buttonRef} commits={commits} />
      <Picker {...props} buttonRef={buttonRef} input={input} />
      <span
        aria-hidden
        className="text-muted-foreground in-data-disabled:hidden pointer-coarse:hidden"
      >
        {allowsMultiple ? strings.dropMultipleLabel : strings.dropLabel}
      </span>
    </div>
  );
}

function ChosenFiles({
  files,
  isDisabled,
  onRemove,
  removeLabel,
  renderItem,
}: {
  files: readonly File[];
  isDisabled: boolean | undefined;
  onRemove: (file: File) => void;
  removeLabel: (name: string) => string;
  renderItem: (item: FileItemProps) => ReactNode;
}) {
  if (files.length === 0) return null;
  return (
    // An app's own input or label in a row isn't this field's.
    <Provider
      values={[
        [FieldErrorContext, null],
        [GroupContext, null],
        [InputContext, null],
        [LabelContext, null],
        [TextAreaContext, null],
        [TextContext, null],
      ]}
    >
      <FileList>
        {files.map((file) => (
          <Fragment key={idOf(file)}>
            {renderItem({
              file,
              isDisabled,
              onRemove: () => {
                onRemove(file);
              },
              removeLabel: removeLabel(file.name),
            })}
          </Fragment>
        ))}
      </FileList>
    </Provider>
  );
}

// What the form submits. Only a DataTransfer can put files in an input, and a
// form reset empties it.
function FormFiles({
  files,
  form,
  name,
  resets,
}: {
  files: readonly File[];
  form: string | undefined;
  name: string | undefined;
  resets: number;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const input = useSlottedContext(InputContext);
  useLayoutEffect(() => {
    if (ref.current === null) return;
    const transfer = new DataTransfer();
    for (const file of files) transfer.items.add(file);
    ref.current.files = transfer.files;
  }, [files, name, resets]);
  if (name === undefined) return null;
  return (
    <input
      disabled={input?.disabled === true}
      form={form}
      hidden
      multiple
      name={name}
      ref={ref}
      type="file"
    />
  );
}

function Picker({
  accept,
  allowsMultiple,
  buttonRef,
  input,
  onPick,
  strings,
}: {
  buttonRef: RefObject<HTMLButtonElement | null>;
  input: InputProps | null | undefined;
} & ChooserProps) {
  return (
    // FileTrigger's input would take the text field's value and ids.
    <InputContext value={null}>
      <FileTrigger
        {...defined({ acceptedFileTypes: accept && pickerTypes(accept) })}
        allowsMultiple={allowsMultiple}
        onSelect={(list) => {
          // Copied, since the next press empties the list.
          onPick({ files: [...(list ?? [])], folders: [] });
        }}
      >
        <ChooseButton
          buttonRef={buttonRef}
          input={input}
          label={
            allowsMultiple ? strings.chooseMultipleLabel : strings.chooseLabel
          }
          requiredHint={strings.requiredHint}
        />
      </FileTrigger>
    </InputContext>
  );
}

function Refusals({ messages }: { messages: readonly string[] }) {
  if (messages.length === 0) return null;
  return (
    <ul
      className="flex flex-col gap-1 text-sm text-destructive-text"
      data-slot="file-field-refusals"
    >
      {messages.map((message) => (
        <li className="wrap-anywhere" key={message}>
          {message}
        </li>
      ))}
    </ul>
  );
}

function renderFileItem(item: FileItemProps) {
  return <FileItem {...item} />;
}

// The input React Aria validates, without the name, which the files go by.
// Focus sent to it, by the label or a blocked submit, goes on to the button.
function ValueInput({
  buttonRef,
  commits,
}: {
  buttonRef: RefObject<HTMLButtonElement | null>;
  commits: number;
}) {
  const { name: _name, ...context } = useSlottedContext(InputContext) ?? {};
  const inputRef = useRef<HTMLInputElement>(null);
  // A choice commits, as a native input's change does, so an error it fixes
  // clears. A reset doesn't, or it would show the required error. Before paint,
  // or React Aria drops the next server error.
  useLayoutEffect(() => {
    if (commits === 0) return;
    inputRef.current?.dispatchEvent(new Event('change', { bubbles: true }));
  }, [commits]);
  return (
    <InputContext value={context}>
      <AriaInput
        aria-hidden
        autoComplete="off"
        className="sr-only"
        onFocus={() => {
          buttonRef.current?.focus();
        }}
        ref={inputRef}
        tabIndex={-1}
      />
    </InputContext>
  );
}
