import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  TreeItem as AriaTreeItem,
  TreeItemContent as AriaTreeItemContent,
  TreeLoadMoreItem as AriaTreeLoadMoreItem,
  type AsyncListData,
} from 'react-aria-components';

import { Spinner } from '#/components/ui/feedback/spinner';
import { Button } from '#/components/ui/inputs/button';
import { announce } from '#/lib/announce';
import { cx } from '#/lib/cx';

import { Row, RowIndent, rowStyles, type TreeRowProps } from './tree-row';

export type LoadingState = AsyncListData<object>['loadingState'];

export type TreeMessages = {
  emptyLabel: string;
  errorLabel: string;
  loadingLabel: string;
  retryLabel: string;
  // Describes a closed item with something selected inside it.
  selectedInsideLabel: string;
};

type RowStatus = 'empty' | 'failed' | 'loading' | 'retrying';

type Say = (status: RowStatus, message: string) => void;

type StatusProps = { onRetry: (() => void) | undefined; status: RowStatus };

export const defaultMessages: TreeMessages = {
  emptyLabel: 'Nothing here yet.',
  errorLabel: 'Couldn’t load.',
  loadingLabel: 'Loading',
  retryLabel: 'Try again',
  selectedInsideLabel: 'Contains selected items',
};

declare global {
  interface OakossUiStrings {
    tree: TreeMessages;
  }
}

// React Aria reads both from an item: it can't be selected, but it still opens
// and takes focus.
export const notSelectable = {
  disabledBehavior: 'selection',
  isDisabled: true,
} as const;

export const MessagesContext = createContext(defaultMessages);

// What an open item says of the items inside it.
export function ItemStatus({
  isEmpty = false,
  loadingState,
  onRetry,
}: Pick<TreeRowProps, 'isEmpty' | 'loadingState' | 'onRetry'>) {
  const status = useStatus(loadingState, isEmpty);
  // A new row for each kind, so focus moves from a retry to what it found.
  return status === null ? null : (
    <StatusItem
      key={status === 'retrying' ? 'failed' : status}
      onRetry={onRetry}
      status={status}
    />
  );
}

function LoadingItem({ say }: { say: Say }) {
  const { loadingLabel } = use(MessagesContext);
  return (
    <AriaTreeLoadMoreItem
      className={cx(rowStyles)}
      data-slot="tree-row-loading"
      isLoading
    >
      {({ level }) => (
        <StatusRow
          level={level}
          message={loadingLabel}
          say={say}
          status="loading"
        >
          <Spinner label={loadingLabel} />
        </StatusRow>
      )}
    </AriaTreeLoadMoreItem>
  );
}

// A failure keeps its row, and so its focus, while it's tried again.
function StatusItem({ onRetry, status }: StatusProps) {
  const text = use(MessagesContext);
  const say = useSayOnce();
  if (status === 'loading') {
    return <LoadingItem say={say} />;
  }
  const message = status === 'empty' ? text.emptyLabel : text.errorLabel;
  const retry = status === 'empty' ? undefined : onRetry;
  return (
    <AriaTreeItem
      allowsArrowNavigation
      className={cx(rowStyles)}
      data-slot={`tree-row-${status === 'empty' ? 'empty' : 'failure'}`}
      focusMode={retry ? 'child' : 'row'}
      {...notSelectable}
      textValue={message}
    >
      <AriaTreeItemContent>
        {({ level }) => (
          <StatusRow level={level} message={message} say={say} status={status}>
            {message}
            {retry ? (
              <Button
                className="px-0 underline after:min-h-8 *:data-[slot=loader]:justify-start pointer-coarse:after:min-h-9"
                isPending={status === 'retrying'}
                onPress={retry}
                size="sm"
                variant="link"
              >
                {text.retryLabel}
              </Button>
            ) : null}
          </StatusRow>
        )}
      </AriaTreeItemContent>
    </AriaTreeItem>
  );
}

function StatusRow({
  children,
  level,
  message,
  say,
  status,
}: {
  children: ReactNode;
  level: number;
  message: string;
  say: Say;
  status: RowStatus;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    // Noted at once, since a retry can fail before the next frame.
    if (status === 'retrying') say(status, message);
    // Only to someone in the tree, who opened it, not as the page loads. A
    // retry's focus arrives a moment after this row.
    const frame = requestAnimationFrame(() => {
      const tree = ref.current?.closest('[role=treegrid]');
      if (tree?.contains(document.activeElement) === true) say(status, message);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [message, say, status]);
  return (
    <Row level={level}>
      <RowIndent />
      <span
        className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 text-muted-foreground"
        ref={ref}
      >
        {children}
      </span>
    </Row>
  );
}

// Once for each status, though its row mounts again whenever the item opens or
// a long list scrolls.
function useSayOnce(): Say {
  const lastRef = useRef<null | RowStatus>(null);
  return useCallback((status, message) => {
    if (lastRef.current === status) return;
    lastRef.current = status;
    if (status !== 'retrying') announce(message);
  }, []);
}

// A retry counts as one until a load succeeds.
function useStatus(
  loadingState: LoadingState | undefined,
  isEmpty: boolean,
): null | RowStatus {
  const [hasFailed, setHasFailed] = useState(loadingState === 'error');
  const isIdle = loadingState === undefined || loadingState === 'idle';
  if (loadingState === 'error' && !hasFailed) setHasFailed(true);
  if (isIdle && hasFailed) setHasFailed(false);
  if (isIdle) return isEmpty ? 'empty' : null;
  if (loadingState === 'error') return 'failed';
  return hasFailed ? 'retrying' : 'loading';
}
