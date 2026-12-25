import type { Decorator, Parameters } from '@storybook/react-vite';

import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';

declare module '@storybook/react-vite' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation merges only with an interface
  interface Parameters {
    // A height, or true or false to frame a story on its Docs page or not.
    docsFrame?: boolean | number;
  }
}

type StoryFrameProps = {
  args: Values;
  globals: Values;
  height: number;
  id: string;
  initialArgs: Values;
  name: string;
};

type StoryWindow = Window & {
  __STORYBOOK_ADDONS_CHANNEL__?: {
    last: (event: string) => unknown;
    once: (event: string, listener: () => void) => void;
  };
  __STORYBOOK_PREVIEW__?: {
    onUpdateArgs: (update: { storyId: string; updatedArgs: Values }) => void;
  };
};

type Values = Record<string, unknown>;

// Tells a frame of ours from Storybook's own embeds.
const frameMark = 'docsFrame';

// Scrolling an element into view inside a frame scrolls the page around it
// too. Firefox ignores `container`, so there the page still moves.
export function keepScrollInFrame(): void {
  if (!new URLSearchParams(location.search).has(frameMark)) return;
  Element.prototype.scrollIntoView = new Proxy(
    // oxlint-disable-next-line typescript/unbound-method -- the proxy passes each call its element
    Element.prototype.scrollIntoView,
    {
      apply: (
        scroll,
        element,
        [options]: [(boolean | ScrollIntoViewOptions)?],
      ) => {
        const given =
          typeof options === 'object'
            ? options
            : { block: options === false ? 'end' : 'start' };
        Reflect.apply(scroll, element, [{ ...given, container: 'nearest' }]);
      },
    },
  );
}

function changed(next: Values, sent: Values): undefined | Values {
  const keys = Object.keys({ ...sent, ...next }).filter(
    (key) => next[key] !== sent[key],
  );
  return keys.length > 0
    ? Object.fromEntries(keys.map((key) => [key, next[key]]))
    : undefined;
}

function storybookIn(frame: HTMLIFrameElement | null) {
  const view: null | StoryWindow | undefined = frame?.contentWindow;
  const {
    __STORYBOOK_ADDONS_CHANNEL__: channel,
    __STORYBOOK_PREVIEW__: preview,
  } = view ?? {};
  return { channel, preview };
}

function StoryFrame(props: StoryFrameProps): ReactNode {
  const { height, name } = props;
  const frameRef = useRef<HTMLIFrameElement>(null);
  const { onLoad, url } = useLiveStory(frameRef, props);
  const style: CSSProperties & Record<'--docs-frame-height', string> = {
    '--docs-frame-height': `${String(height)}px`,
  };

  return (
    // oxlint-disable-next-line react/iframe-missing-sandbox -- our own story, which needs scripts and this page's origin
    <iframe
      // Keeps an open dialog from taking focus as it loads, in Chromium and
      // until the reader clicks or types on the page.
      allow="focus-without-user-activation 'none'"
      className="block h-(--docs-frame-height) w-full border-0"
      loading="lazy"
      onLoad={onLoad}
      ref={frameRef}
      src={url}
      style={style}
      title={name}
    />
  );
}

// `embed` keeps the story from running its play function.
function storyUrl(id: string, globals: Values): string {
  const search = new URLSearchParams({
    embed: 'true',
    [frameMark]: 'true',
    globals: Object.entries(globals)
      .filter(([, value]) => typeof value === 'string')
      .map(([key, value]) => `${key}:${String(value)}`)
      .join(';'),
    id,
    viewMode: 'story',
  });
  return `iframe.html?${search}`;
}

// Controls reach the frame through its preview's own method: an event sent on
// the frame's channel reached the page too and undid typing. The toolbar needs
// nothing, since Storybook redraws the whole Docs page, and each frame with it.
function useLiveStory(
  frameRef: RefObject<HTMLIFrameElement | null>,
  { args, globals, id, initialArgs }: StoryFrameProps,
): { onLoad: () => void; url: string } {
  // The address is fixed for the frame's life: a new one would reload it.
  const [frame, setFrame] = useState(() => ({
    renders: 0,
    url: storyUrl(id, globals),
  }));
  const { renders, url } = frame;
  const sentRef = useRef(initialArgs);

  useEffect(() => {
    const { preview } = storybookIn(frameRef.current);
    if (renders === 0 || preview === undefined) return;
    const updatedArgs = changed(args, sentRef.current);
    sentRef.current = args;
    if (updatedArgs) preview.onUpdateArgs({ storyId: id, updatedArgs });
  }, [args, frameRef, id, renders]);

  // Each load starts the story over from its initial args, a reload included.
  const onRendered = () => {
    sentRef.current = initialArgs;
    setFrame((last) => ({ ...last, renders: last.renders + 1 }));
  };
  const onLoad = () => {
    const { channel, preview } = storybookIn(frameRef.current);
    if (channel === undefined || preview === undefined) {
      setFrame(() => {
        throw new Error("Controls can't reach this frame's Storybook preview");
      });
      return;
    }
    if (channel.last('storyRendered') === undefined) {
      channel.once('storyRendered', onRendered);
    } else {
      onRendered();
    }
  };
  return { onLoad, url };
}

// Tall enough for a dialog, which changes its layout on a screen under 500px.
const defaultHeight = 560;

// `docsFrame` wins over the args, and the initial args decide, so Controls
// can't unframe a story.
function frameHeight(
  docsFrame: Parameters['docsFrame'],
  initialArgs: Values,
): number {
  if (typeof docsFrame === 'number') return docsFrame;
  const isFramed =
    docsFrame ??
    (initialArgs.defaultOpen === true || initialArgs.isOpen === true);
  return isFramed ? defaultHeight : 0;
}

// An overlay open on load covers its whole Docs page, locks its scrolling and
// makes the rest inert, so its story gets its own document there.
export const withDocsFrame: Decorator = (Story, context) => {
  const height = frameHeight(context.parameters.docsFrame, context.initialArgs);
  if (height === 0 || context.viewMode !== 'docs') return <Story />;
  return (
    <StoryFrame
      args={context.args}
      globals={{ ...context.globals, theme: context.globals.theme ?? 'dark' }}
      height={height}
      id={context.id}
      initialArgs={context.initialArgs}
      name={context.name}
    />
  );
};
