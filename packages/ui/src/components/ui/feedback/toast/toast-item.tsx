import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import { mergeProps } from 'react-aria/mergeProps';
import { type ToastAria, useToast } from 'react-aria/useToast';
import { tv } from 'tailwind-variants/lite';

import * as Icon from '#/components/icons';
import { Spinner } from '#/components/ui/feedback/spinner';
import { Button } from '#/components/ui/inputs/button';
import { cn } from '#/lib/cx';
import { isEmptyNode } from '#/lib/empty-node';

import type { ToastStore } from './toast-store';

import {
  announcement,
  type ToastAction as ToastActionOptions,
  type ToastContent,
  type ToastIntent,
  type ToastItem,
  type ToastPriority,
  type ToastSlot,
} from './toast-core';
import { useToastHeight, useToastLifecycle, useToastSwipe } from './use-toast';

export type ToastAnnounce = (message: string, priority: ToastPriority) => void;

type ToastItemProps = {
  align: 'center' | 'end' | 'start';
  closeLabel: string | undefined;
  icons: ToastIcons | undefined;
  item: ToastItem;
  onAnnounce: ToastAnnounce;
  onHeight: (height: number) => void;
  pendingLabel: string | undefined;
  side: 'bottom' | 'top';
  slot: ToastSlot;
  store: ToastStore;
};

const styles = tv({
  slots: {
    // A button reaches 6px into the padding above and below, so it centers
    // on the title's line without making a one-line toast taller; at the
    // end, 8px, so its X sits as far from the edge as the icon at the start.
    close: '-my-1.5 -me-2 shrink-0',
    inner:
      'flex w-full items-start gap-3 p-4 transition-opacity duration-200 group-data-behind/toast:opacity-0',
    toast: [
      'outline-hidden focus-visible:outline-(length:--ring-width) focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
      'group/toast absolute inset-x-4 z-(--toast-z) translate-y-(--toast-offset) scale-(--toast-scale) transform-(--toast-swipe) touch-pinch-zoom overflow-hidden rounded-panel border border-border bg-popover text-sm text-popover-foreground shadow-lg transition duration-200 ease-out in-data-scrollable:touch-pan-y data-behind:h-(--toast-front-height) data-swiping:transition-none',
      'aria-hidden:opacity-0 entering:scale-95 entering:opacity-0 exiting:scale-95 exiting:opacity-0',
    ],
  },
  variants: {
    side: {
      bottom: { toast: 'bottom-4 origin-bottom' },
      top: { toast: 'top-4 origin-top' },
    },
  },
});

export type ToastIcons = Partial<Record<ToastIntent, ReactNode>>;

type SlotStyle = CSSProperties &
  Record<'--toast-offset' | '--toast-scale' | '--toast-z', string>;

type ToastTextParts = {
  descriptionProps: ToastAria['descriptionProps'];
  descriptionRef: RefObject<HTMLDivElement | null>;
  titleProps: ToastAria['titleProps'];
  titleRef: RefObject<HTMLDivElement | null>;
};

// A non-modal alertdialog for keyboard reach; announcing is the Toaster's
// live regions' job, so none of its content is a live region.
export function ToastItemView(props: ToastItemProps) {
  const { closeLabel, icons, item, pendingLabel, side, slot, store } = props;
  const parts = useToastParts(props);
  const { aria } = parts;
  const s = styles({ side });
  const style: SlotStyle = {
    '--toast-offset': `${String(slot.offset)}px`,
    '--toast-scale': String(slot.scale),
    '--toast-z': String(slot.z),
  };

  return (
    <div
      {...mergeProps(aria.toastProps, parts.keyboardProps, parts.swipeProps)}
      {...labelling(item.content, aria.toastProps)}
      {...stateAttributes(item, slot, parts.isEntering)}
      className={cn(s.toast())}
      data-slot="toast"
      ref={parts.ref}
      style={style}
    >
      <ToastInner
        aria={aria}
        closeLabel={closeLabel}
        descriptionRef={parts.descriptionRef}
        icons={icons}
        innerRef={parts.innerRef}
        item={item}
        pendingLabel={pendingLabel}
        store={store}
        titleRef={parts.titleRef}
      />
    </div>
  );
}

function isNamed(title: ReactNode): title is string {
  return typeof title === 'string' && title.trim() !== '';
}

// A custom toast with a string title is named by it; otherwise a toast points
// at its own parts, the description only when one rendered.
function labelling(
  content: ToastContent,
  toastProps: { 'aria-describedby'?: string | undefined },
) {
  if (content.custom) {
    return isNamed(content.title)
      ? {
          'aria-describedby': undefined,
          'aria-label': content.title,
          'aria-labelledby': undefined,
        }
      : { 'aria-describedby': undefined };
  }
  return {
    'aria-describedby': isEmptyNode(content.description)
      ? undefined
      : toastProps['aria-describedby'],
  };
}

// A blank message keeps React Aria's translated label.
function labelOr(message: string | undefined, fallback: string | undefined) {
  if (message !== undefined && message.trim() !== '') return message;
  return fallback ?? '';
}

function stateAttributes(
  item: ToastItem,
  slot: ToastSlot,
  isEntering: boolean,
) {
  return {
    'aria-hidden': slot.isHidden || undefined,
    'data-behind': slot.isBehind || undefined,
    'data-entering': isEntering || undefined,
    'data-exiting': item.isExiting || undefined,
    'data-intent': item.content.intent,
    inert: slot.isHidden,
  };
}

// The part a collapsed stack never clips, so its height is the toast's own.
function ToastInner({
  aria,
  closeLabel,
  descriptionRef,
  icons,
  innerRef,
  item,
  pendingLabel,
  store,
  titleRef,
}: {
  aria: ToastAria;
  descriptionRef: RefObject<HTMLDivElement | null>;
  innerRef: RefObject<HTMLDivElement | null>;
  titleRef: RefObject<HTMLDivElement | null>;
} & Pick<
  ToastItemProps,
  'closeLabel' | 'icons' | 'item' | 'pendingLabel' | 'store'
>) {
  const s = styles();
  return (
    <div className={cn(s.inner())} data-slot="toast-inner" ref={innerRef}>
      <ToastBody
        descriptionProps={aria.descriptionProps}
        descriptionRef={descriptionRef}
        icons={icons}
        item={item}
        onActionDone={() => {
          store.actionDone(item);
        }}
        pendingLabel={pendingLabel}
        titleProps={aria.titleProps}
        titleRef={titleRef}
      />
      <ToastClose
        className={cn(s.close())}
        label={labelOr(closeLabel, aria.closeButtonProps['aria-label'])}
        onPress={() => store.close(item.key)}
      />
    </div>
  );
}

// Announces a toast when it appears and whenever its text changes; an update
// that only restarts its timer says nothing new.
function useAnnouncement(
  item: ToastItem,
  onAnnounce: ToastAnnounce,
  titleRef: RefObject<HTMLElement | null>,
  descriptionRef: RefObject<HTMLElement | null>,
) {
  const announcedRef = useRef({ message: '', version: 0 });
  useEffect(() => {
    const last = announcedRef.current;
    if (item.isExiting || last.version === item.version) return;
    const { content } = item;
    const message =
      content.custom && isNamed(content.title)
        ? announcement(content.title)
        : announcement(
            titleRef.current?.textContent,
            descriptionRef.current?.textContent,
          );
    announcedRef.current = { message, version: item.version };
    if (message !== last.message) onAnnounce(message, content.priority);
  });
}

function useToastParts({
  align,
  item,
  onAnnounce,
  onHeight,
  side,
  slot,
  store,
}: Pick<
  ToastItemProps,
  'align' | 'item' | 'onAnnounce' | 'onHeight' | 'side' | 'slot' | 'store'
>) {
  const ref = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const descriptionRef = useRef<HTMLDivElement>(null);
  const aria = useToast({ toast: item }, store, ref);
  const { isEntering, keyboardProps } = useToastLifecycle(ref, item, store);
  useAnnouncement(item, onAnnounce, titleRef, descriptionRef);
  useToastHeight({ inner: innerRef, onHeight, outer: ref });
  const swipeProps = useToastSwipe({
    align,
    isDisabled: item.isExiting || slot.isHidden,
    onSwipe: () => store.close(item.key),
    ref,
    side,
  });
  return {
    aria,
    descriptionRef,
    innerRef,
    isEntering,
    keyboardProps,
    ref,
    swipeProps,
    titleRef,
  };
}

const bodyStyles = tv({
  slots: {
    action: '-my-1.5 shrink-0',
    content: 'grid min-w-0 flex-1 gap-1',
    description: 'line-clamp-2 text-muted-foreground',
    icon: 'mt-0.5 flex size-4 shrink-0 items-center justify-center [&_svg]:size-4',
    title: 'font-medium',
  },
  variants: {
    intent: {
      destructive: { icon: 'text-destructive-text' },
      info: { icon: 'text-info-text' },
      loading: { icon: 'text-muted-foreground' },
      neutral: { icon: 'text-muted-foreground' },
      success: { icon: 'text-success-text' },
      warning: { icon: 'text-warning-text' },
    },
  },
});

const defaultIcons: Record<ToastIntent, ReactNode> = {
  destructive: <Icon.CircleAlert />,
  info: <Icon.Info />,
  loading: <Spinner aria-hidden />,
  neutral: null,
  success: <Icon.CircleCheck />,
  warning: <Icon.TriangleAlert />,
};

function iconFor(content: ToastContent, icons: ToastIcons | undefined) {
  if (content.icon !== undefined) return content.icon;
  const icon = icons?.[content.intent];
  return icon === undefined ? defaultIcons[content.intent] : icon;
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'then' in value &&
    typeof value.then === 'function'
  );
}

// A promise from the action keeps it pending; a failure goes to the action's
// onError (reportError otherwise) and leaves the toast open. Pending belongs
// to the toast version that started it, so an update in place keeps the
// button, and its focus, without inheriting the old action's work.
function ToastAction({
  action,
  className,
  onDone,
  pendingLabel,
  version,
}: {
  action: ToastActionOptions;
  className: string;
  onDone: () => void;
  pendingLabel: string | undefined;
  version: number;
}) {
  const [pendingVersion, setPendingVersion] = useState<number>();

  async function act() {
    const started = version;
    try {
      const result = action.onPress();
      if (isPromiseLike(result)) {
        setPendingVersion(started);
        await result;
      }
    } catch (error) {
      (action.onError ?? reportError)(error);
      return;
    } finally {
      setPendingVersion((current) =>
        current === started ? undefined : current,
      );
    }
    onDone();
  }

  return (
    <Button
      className={cn(className)}
      data-slot="toast-action"
      isPending={pendingVersion === version}
      onPress={() => void act()}
      pendingLabel={pendingLabel}
      size="sm"
      variant="outline"
    >
      {action.label}
    </Button>
  );
}

// A custom toast draws itself inside the part that names it when its title
// can't; otherwise the icon, the text and the action.
function ToastBody({
  icons,
  item,
  onActionDone,
  pendingLabel,
  ...parts
}: {
  icons: ToastIcons | undefined;
  item: ToastItem;
  onActionDone: () => void;
  pendingLabel: string | undefined;
} & ToastTextParts) {
  const { content } = item;
  if (content.custom) {
    return <ToastCustom item={item} render={content.custom} {...parts} />;
  }
  const s = bodyStyles({ intent: content.intent });
  const icon = iconFor(content, icons);
  return (
    <>
      {isEmptyNode(icon) ? null : (
        <span aria-hidden className={cn(s.icon())} data-slot="toast-icon">
          {icon}
        </span>
      )}
      <ToastText content={content} {...parts} />
      {content.action ? (
        <ToastAction
          action={content.action}
          className={cn(s.action())}
          onDone={onActionDone}
          pendingLabel={pendingLabel}
          version={item.version}
        />
      ) : null}
    </>
  );
}

function ToastClose({
  className,
  label,
  onPress,
}: {
  className: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Button
      aria-label={label}
      className={cn(className)}
      data-slot="toast-close"
      onPress={onPress}
      size="icon-sm"
      variant="ghost"
    >
      <Icon.X />
    </Button>
  );
}

function ToastCustom({
  item,
  render,
  titleProps,
  titleRef,
}: { item: ToastItem; render: (id: string) => ReactNode } & ToastTextParts) {
  return (
    <div
      {...titleProps}
      className={cn(bodyStyles().content())}
      data-slot="toast-content"
      ref={titleRef}
    >
      {render(item.key)}
    </div>
  );
}

function ToastText({
  content,
  descriptionProps,
  descriptionRef,
  titleProps,
  titleRef,
}: { content: ToastContent } & ToastTextParts) {
  const s = bodyStyles();
  return (
    <div className={cn(s.content())} data-slot="toast-content">
      <div
        {...titleProps}
        className={cn(s.title())}
        data-slot="toast-title"
        ref={titleRef}
      >
        {content.title}
      </div>
      {isEmptyNode(content.description) ? null : (
        <div
          {...descriptionProps}
          className={cn(s.description())}
          data-slot="toast-description"
          ref={descriptionRef}
        >
          {content.description}
        </div>
      )}
    </div>
  );
}
