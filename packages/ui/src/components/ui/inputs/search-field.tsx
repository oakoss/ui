import type { InputHTMLAttributes, ReactNode, Ref } from 'react';

import {
  Button as AriaButton,
  SearchField as AriaSearchField,
  type SearchFieldProps as AriaSearchFieldProps,
  ButtonContext,
} from 'react-aria-components';

import type { FieldMessages, Shortcut } from '#/components/ui/inputs/field';
import type { ErrorTiming } from '#/hooks/use-field-validation';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { Input, type InputSize } from '#/components/ui/inputs/input';
import {
  InputGroup,
  InputGroupAddon,
  type InputGroupSlots,
  useFieldShortcut,
} from '#/components/ui/inputs/input-group';
import {
  requiredFields,
  useRequiredValue,
} from '#/components/ui/inputs/report-value-missing';
import { cn, cx, defined } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

const defaultStrings = { label: 'Search' };

declare global {
  interface OakossUiStrings {
    searchField: typeof defaultStrings;
  }
}

export type SearchFieldProps = {
  errorTiming?: ErrorTiming;
  ref?: Ref<HTMLDivElement>;
  requiredLabel?: string;
} & Omit<AriaSearchFieldProps, 'children'> &
  Shortcut<LayoutProps>;

type LayoutProps = {
  enterKeyHint?: InputHTMLAttributes<HTMLInputElement>['enterKeyHint'];
  placeholder?: string | undefined;
  size?: InputSize | undefined;
} & FieldMessages &
  InputGroupSlots;

export function SearchField({
  'aria-label': ariaLabel = '',
  children,
  className,
  enterKeyHint = 'search',
  label,
  placeholder,
  size,
  ...props
}: SearchFieldProps) {
  const strings = useStrings('searchField', defaultStrings);
  const shownLabel =
    typeof label === 'string' && label.trim() === '' ? undefined : label;
  const isNamed =
    !isEmptyNode(shownLabel) ||
    ariaLabel.trim() !== '' ||
    (props['aria-labelledby'] ?? '').trim() !== '';
  const required = useRequiredValue(requiredFields.search, {
    ...props,
    label: shownLabel,
  });
  const { decorations, fieldProps, layout } = useFieldShortcut(
    required.messages,
    required.props,
  );
  const control = (
    <Control
      {...decorations}
      enterKeyHint={enterKeyHint}
      placeholder={placeholder}
      size={size}
    />
  );
  return (
    <AriaSearchField
      {...fieldProps}
      {...defined({
        'aria-label':
          isNamed || children !== undefined
            ? ariaLabel || undefined
            : strings.label,
      })}
      className={cx('group/search-field flex flex-col gap-2', className)}
      data-slot="search-field"
      {...required.fieldProps}
    >
      {children === undefined ? layout(control) : required.layout(children)}
    </AriaSearchField>
  );
}

// The span keeps the button, disabled in a read-only field, from fading the
// whole InputGroup.
export function SearchFieldClear() {
  return (
    <span className="contents">
      <AriaButton
        className={cn(
          'bg-linear-to-b from-transparent to-transparent hover:from-current/8 hover:to-current/8 not-data-rac:active:from-current/12 not-data-rac:active:to-current/12 pressed:from-current/12 pressed:to-current/12',
          'order-last flex aspect-square shrink-0 items-center justify-center self-stretch text-muted-foreground outline-hidden transition-colors select-none group-data-empty/search-field:invisible group-data-readonly/search-field:invisible hover:text-foreground max-sm:min-w-11 [&>svg]:size-4',
        )}
        data-slot="search-field-clear"
      >
        <Icon.X aria-hidden />
      </AriaButton>
    </span>
  );
}

function Control({
  end,
  enterKeyHint,
  placeholder,
  size,
  start,
}: { end: ReactNode; start: ReactNode } & Pick<
  LayoutProps,
  'enterKeyHint' | 'placeholder' | 'size'
>) {
  return (
    <InputGroup className="overflow-hidden" size={size}>
      <InputGroupAddon>
        <Icon.Search aria-hidden />
      </InputGroupAddon>
      {start === null ? null : (
        <Decoration align="inline-start">{start}</Decoration>
      )}
      <Input
        enterKeyHint={enterKeyHint}
        {...defined({ placeholder })}
        size={size}
      />
      {end === null ? null : <Decoration align="inline-end">{end}</Decoration>}
      <SearchFieldClear />
    </InputGroup>
  );
}

function Decoration({
  align,
  children,
}: {
  align: 'inline-end' | 'inline-start';
  children: ReactNode;
}) {
  return (
    <ButtonContext value={null}>
      <InputGroupAddon align={align}>{children}</InputGroupAddon>
    </ButtonContext>
  );
}
