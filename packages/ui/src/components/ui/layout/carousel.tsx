import useEmblaCarousel, {
  type UseEmblaCarouselType,
} from 'embla-carousel-react';
import {
  type ComponentProps,
  createContext,
  use,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocale } from 'react-aria-components';

import * as Icon from '#/components/icons';
import { useStrings } from '#/components/strings-provider';
import { Button, type ButtonProps } from '#/components/ui/inputs/button';
import { cn, cx, defined } from '#/lib/cx';

export type CarouselApi = UseEmblaCarouselType[1];

export type CarouselMessages = {
  carousel: string;
  next: string;
  previous: string;
  // Slides at least half on screen, from 1 in reading order, once at rest.
  showing: (slides: number[], count: number) => string;
  slide: (index: number, count: number) => string;
  slideRole: string;
};

export type CarouselOptions = EmblaParameters[0];

export type CarouselPlugin = EmblaParameters[1];

export type CarouselProps = (
  | { 'aria-label': string; 'aria-labelledby'?: string }
  | { 'aria-label'?: string; 'aria-labelledby': string }
) & {
  messages?: Partial<CarouselMessages>;
  opts?: CarouselOptions;
  orientation?: Orientation;
  plugins?: CarouselPlugin;
  setApi?: (api: CarouselApi) => void;
} & ComponentProps<'div'>;

export type CarouselStepProps = { 'aria-label'?: string } & Omit<
  ButtonProps,
  'aria-label' | 'children'
>;

type CarouselContextValue = {
  api: CarouselApi;
  carouselRef: UseEmblaCarouselType[0];
  messages: CarouselMessages;
  opts: CarouselOptions;
  orientation: Orientation;
  state: CarouselState;
} & ReturnType<typeof useCarouselSteps>;

type EmblaParameters = Parameters<typeof useEmblaCarousel>;

type Orientation = 'horizontal' | 'vertical';

const defaultMessages: CarouselMessages = {
  carousel: 'carousel',
  next: 'Next slide',
  previous: 'Previous slide',
  showing: describeSlides,
  slide: (index, count) => `${String(index)} of ${String(count)}`,
  slideRole: 'slide',
};

declare global {
  interface OakossUiStrings {
    carousel: CarouselMessages;
  }
}

const steps = {
  horizontal: {
    next: { icon: Icon.ChevronRight, place: 'inset-y-0 -end-12 my-auto' },
    previous: { icon: Icon.ChevronLeft, place: 'inset-y-0 -start-12 my-auto' },
  },
  vertical: {
    next: { icon: Icon.ChevronDown, place: 'inset-x-0 -bottom-12 mx-auto' },
    previous: { icon: Icon.ChevronUp, place: 'inset-x-0 -top-12 mx-auto' },
  },
} as const;

const CarouselContext = createContext<CarouselContextValue | null>(null);

type Api = NonNullable<UseEmblaCarouselType[1]>;

type CarouselDirection = 'next' | 'previous';

type CarouselState = {
  // The slides at least half on screen, in reading order, once the carousel
  // has moved and settled; empty before, so nothing is announced on load.
  announced: number[];
  canScrollNext: boolean;
  canScrollPrev: boolean;
  // The index of the slide holding focus, or -1.
  focused: number;
  // The slides with any part on screen.
  inView: number[];
  slides: HTMLElement[];
};

export function Carousel({
  children,
  className,
  messages,
  opts,
  orientation = 'horizontal',
  plugins,
  setApi,
  ...props
}: CarouselProps) {
  const { direction } = useLocale();
  const axis = orientation === 'horizontal' ? 'x' : 'y';
  const [carouselRef, api] = useEmblaCarousel(
    { direction, watchDrag: isOwnDrag, ...opts, axis },
    plugins,
  );
  const state = useCarouselState(api);
  const own = defined({ ...messages });
  const text = { ...useStrings('carousel', defaultMessages), ...own };

  useEffect(() => {
    if (api) setApi?.(api);
  }, [api, setApi]);

  return (
    <CarouselContext
      value={{
        api,
        carouselRef,
        messages: text,
        opts,
        orientation,
        state,
        ...useCarouselSteps(api),
      }}
    >
      <div
        aria-roledescription={text.carousel}
        data-slot="carousel"
        role="region"
        {...props}
        className={cn('relative', className)}
      >
        {children}
        <CarouselStatus />
      </div>
    </CarouselContext>
  );
}

export function CarouselContent({
  className,
  ...props
}: ComponentProps<'div'>) {
  const { carouselRef, orientation } = useCarouselContext();
  return (
    <div
      className="overflow-hidden"
      data-slot="carousel-content"
      ref={carouselRef}
    >
      <div
        {...props}
        className={cn(
          'flex',
          orientation === 'horizontal' ? '-ms-4' : '-mt-4 flex-col',
          className,
        )}
      />
    </div>
  );
}

// Slides out of view leave the tab order and the accessibility tree, unless
// focus is inside one, as when a drag carries a focused link away.
export function CarouselItem({
  className,
  ref,
  ...props
}: ComponentProps<'div'>) {
  const { messages, orientation, state } = useCarouselContext();
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  // Set by a stable callback as it mounts, so a mount effect can read it.
  const nodeRef = useRef<HTMLDivElement>(null);
  useImperativeHandle<HTMLDivElement | null, HTMLDivElement | null>(
    ref,
    () => nodeRef.current,
    [],
  );
  const attach = useCallback((element: HTMLDivElement | null) => {
    nodeRef.current = element;
    setNode(element);
  }, []);
  const index = node === null ? -1 : state.slides.indexOf(node);
  const isHidden =
    index !== -1 && !state.inView.includes(index) && state.focused !== index;
  const count = state.slides.length;
  const name = index === -1 ? undefined : messages.slide(index + 1, count);
  return (
    <div
      aria-label={name}
      aria-roledescription={messages.slideRole}
      data-slot="carousel-item"
      inert={isHidden}
      ref={attach}
      role="group"
      {...props}
      className={cn(
        'min-w-0 shrink-0 grow-0 basis-full',
        orientation === 'horizontal' ? 'ps-4' : 'pt-4',
        className,
      )}
    />
  );
}

export function CarouselNext(props: CarouselStepProps) {
  return <CarouselStep direction="next" {...props} />;
}

export function CarouselPrevious(props: CarouselStepProps) {
  return <CarouselStep direction="previous" {...props} />;
}

// shadcn's shape, plus the slides with any part on screen.
export function useCarousel(): {
  api: CarouselApi;
  canScrollNext: boolean;
  canScrollPrev: boolean;
  carouselRef: UseEmblaCarouselType[0];
  opts: CarouselOptions;
  orientation: Orientation;
  scrollNext: () => void;
  scrollPrev: () => void;
  slidesInView: number[];
} {
  const { api, carouselRef, opts, orientation, scrollNext, scrollPrev, state } =
    useCarouselContext();
  return {
    api,
    canScrollNext: state.canScrollNext,
    canScrollPrev: state.canScrollPrev,
    carouselRef,
    opts,
    orientation,
    scrollNext,
    scrollPrev,
    slidesInView: state.inView,
  };
}

function CarouselStatus() {
  const { messages, state } = useCarouselContext();
  return (
    <div className="sr-only" role="status">
      {state.announced.length > 0 &&
        messages.showing(
          state.announced.map((index) => index + 1),
          state.slides.length,
        )}
    </div>
  );
}

function CarouselStep({
  'aria-label': label,
  className,
  direction,
  ref,
  size = 'icon-sm',
  variant = 'outline',
  ...props
}: { direction: CarouselDirection } & CarouselStepProps) {
  const { go, handoffRef, messages, orientation, refs, state } =
    useCarouselContext();
  useImperativeHandle<HTMLButtonElement | null, HTMLButtonElement | null>(
    ref,
    () => refs[direction].current,
    [direction, refs],
  );
  const isNext = direction === 'next';
  const isDisabled = isNext ? !state.canScrollNext : !state.canScrollPrev;
  const { icon: StepIcon, place } = steps[orientation][direction];
  useLayoutEffect(() => {
    if (isDisabled || handoffRef.current !== direction) return;
    handoffRef.current = null;
    refs[direction].current?.focus();
  });
  return (
    <Button
      data-slot={`carousel-${direction}`}
      intent="neutral"
      isDisabled={isDisabled}
      onPress={() => {
        go(direction);
      }}
      variant={variant}
      {...props}
      aria-label={label ?? messages[direction]}
      className={cx(['absolute touch-manipulation', place], className)}
      ref={refs[direction]}
      size={size}
    >
      <StepIcon
        className={cn(orientation === 'horizontal' && 'rtl:rotate-180')}
      />
    </Button>
  );
}

function useCarouselContext() {
  const context = use(CarouselContext);
  if (context) return context;
  throw new Error('useCarousel must be used within a <Carousel />');
}

const initialState: CarouselState = {
  announced: [],
  canScrollNext: false,
  canScrollPrev: false,
  focused: -1,
  inView: [],
  slides: [],
};

// What the status region says: the slides at rest after a move, held while
// a pointer grabs the row and cleared when the slides change.
function announcer(api: Api, onChange: () => void) {
  let announced: number[] = [];
  let cancelRest: (() => void) | undefined;
  let isPending = false;
  const wait = () => {
    cancelRest?.();
    cancelRest = waitForRest(api, () => {
      isPending = false;
      announced = slidesInView(api.rootNode(), api.slideNodes(), 0.5);
      onChange();
    });
  };
  return {
    cancel: () => cancelRest?.(),
    clear: () => {
      cancelRest?.();
      isPending = false;
      announced = [];
    },
    hold: () => cancelRest?.(),
    read: () => announced,
    release: () => {
      if (isPending) wait();
    },
    schedule: () => {
      isPending = true;
      wait();
    },
  };
}

// The default announcement: "Slide 2 of 5", "Slides 4 to 6 of 9", or a
// wrapped loop's "Slides 4, 5 and 1 of 5".
function describeSlides(slides: number[], count: number) {
  const [first = 0, last = 0] = [slides.at(0), slides.at(-1)];
  const of = `of ${String(count)}`;
  if (slides.length === 1) return `Slide ${String(first)} ${of}`;
  const isRun = slides.every(
    (n, i) => i === 0 || n === (slides[i - 1] ?? 0) + 1,
  );
  return isRun
    ? `Slides ${String(first)} to ${String(last)} ${of}`
    : `Slides ${slides.slice(0, -1).join(', ')} and ${String(last)} ${of}`;
}

function indexOfSlide(slides: HTMLElement[], target: EventTarget | null) {
  return target instanceof Node
    ? slides.findIndex((slide) => slide.contains(target))
    : -1;
}

// A drag that starts in a carousel nested in a slide moves only that one.
function isOwnDrag(api: Api, event: Event) {
  return (
    event.target instanceof Element &&
    event.target.closest('[data-slot=carousel-content]') === api.rootNode()
  );
}

// The slides showing at least `share` of their size, in reading order.
// Embla's own list counts a slide that only touches the viewport's edge,
// and is empty until its observer first reports.
function slidesInView(root: HTMLElement, slides: HTMLElement[], share = 0) {
  const view = root.getBoundingClientRect();
  const isRtl = getComputedStyle(root).direction === 'rtl';
  const row = slides[0]?.parentElement;
  const isColumn = row
    ? getComputedStyle(row).flexDirection === 'column'
    : false;
  return slides
    .map((slide, index) => ({ box: slide.getBoundingClientRect(), index }))
    .filter(({ box }) => {
      const width =
        Math.min(box.right, view.right) - Math.max(box.left, view.left);
      const height =
        Math.min(box.bottom, view.bottom) - Math.max(box.top, view.top);
      return (
        width >= Math.max(1, box.width * share) &&
        height >= Math.max(1, box.height * share)
      );
    })
    .toSorted((a, b) => {
      if (isColumn) return a.box.top - b.box.top;
      return isRtl ? b.box.right - a.box.right : a.box.left - b.box.left;
    })
    .map(({ index }) => index);
}

// What an Embla carousel shows and where focus is, read again whenever
// either changes.
function useCarouselState(api: UseEmblaCarouselType[1]) {
  const [state, setState] = useState(initialState);
  useEffect(() => (api ? watch(api, setState) : undefined), [api]);
  return state;
}

// Steps for the Previous and Next buttons. A focused button that disables
// drops focus to the page as the attribute lands, so `handoffRef` names the
// other button, which takes focus once it renders enabled.
function useCarouselSteps(api: UseEmblaCarouselType[1]) {
  const handoffRef = useRef<CarouselDirection | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const refs = useMemo(() => ({ next: nextRef, previous: previousRef }), []);
  const go = (direction: CarouselDirection) => {
    if (!api) return;
    const wasFocused = refs[direction].current === document.activeElement;
    // Embla animates in script, which the reduced-motion CSS can't reach.
    const isReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (direction === 'next') api.scrollNext(isReduced);
    else api.scrollPrev(isReduced);
    const canGoOn =
      direction === 'next' ? api.canScrollNext() : api.canScrollPrev();
    if (wasFocused && !canGoOn) {
      handoffRef.current = direction === 'next' ? 'previous' : 'next';
    }
  };
  const scrollNext = () => {
    go('next');
  };
  const scrollPrev = () => {
    go('previous');
  };
  return { go, handoffRef, refs, scrollNext, scrollPrev };
}

// Calls onRest once the slide row moves under half a pixel for two frames,
// and returns a cancel. Embla's settle event comes over a second after the
// slides look still, and never fired in Storybook's test browser.
function waitForRest(api: Api, onRest: () => void) {
  let frame = 0;
  let last = NaN;
  let stillFrames = 0;
  const check = () => {
    const box = api.containerNode().getBoundingClientRect();
    const position = box.left + box.top;
    stillFrames = Math.abs(position - last) < 0.5 ? stillFrames + 1 : 0;
    last = position;
    if (stillFrames < 2) frame = requestAnimationFrame(check);
    else onRest();
  };
  frame = requestAnimationFrame(check);
  return () => {
    cancelAnimationFrame(frame);
  };
}

function watch(api: Api, setState: (state: CarouselState) => void) {
  const root = api.rootNode();
  const update = (focus: EventTarget | null) => {
    setState({
      announced: status.read(),
      canScrollNext: api.canScrollNext(),
      canScrollPrev: api.canScrollPrev(),
      focused: indexOfSlide(api.slideNodes(), focus),
      inView: slidesInView(root, api.slideNodes()),
      slides: api.slideNodes(),
    });
  };
  const onChange = () => {
    update(document.activeElement);
  };
  const status = announcer(api, onChange);
  // Slides added, removed or resized make the last announcement stale.
  const onLayout = () => {
    status.clear();
    onChange();
  };
  const onSelect = () => {
    status.schedule();
    onChange();
  };
  const handlers = [
    ['pointerDown', status.hold],
    ['pointerUp', status.release],
    ['reInit', onLayout],
    ['resize', onLayout],
    ['select', onSelect],
    ['slidesInView', onChange],
  ] as const;
  // Focus leaving a slide that's out of view hides it; its relatedTarget is
  // where focus is going.
  const onFocusOut = (event: FocusEvent) => {
    update(event.relatedTarget);
  };
  onChange();
  for (const [event, handler] of handlers) api.on(event, handler);
  root.addEventListener('focusout', onFocusOut);
  return () => {
    for (const [event, handler] of handlers) api.off(event, handler);
    status.cancel();
    root.removeEventListener('focusout', onFocusOut);
  };
}
