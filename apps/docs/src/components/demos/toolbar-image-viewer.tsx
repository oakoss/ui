import * as Icon from '@oakoss/ui/components/icons';
import { Kbd } from '@oakoss/ui/components/ui/data/kbd';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Toolbar, ToolbarGroup } from '@oakoss/ui/components/ui/inputs/toolbar';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import {
  Tooltip,
  TooltipTrigger,
} from '@oakoss/ui/components/ui/overlays/tooltip';
import { announce } from '@oakoss/ui/lib/announce';
import {
  type ComponentProps,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';

const levels = [50, 75, 100, 150, 200];
const pages = ['Cover', 'Births', 'Marriages'];

type StepProps = { onChange: (next: number) => void; value: number };

export function ToolbarImageViewer() {
  const [level, setLevel] = useState(2);
  const [page, setPage] = useState(0);
  const viewerRef = useRef<HTMLDivElement>(null);

  function changeLevel(next: number) {
    const zoom = levels[next];
    if (zoom === undefined) return;
    setLevel(next);
    announce(`Zoom ${String(zoom)}%`);
  }

  function changePage(next: number) {
    setPage(next);
    announce(`Page ${String(next + 1)}, ${pages[next] ?? ''}`);
  }

  useZoomKeys(viewerRef, (step) => changeLevel(level + step));

  return (
    <div
      aria-label="Parish register"
      className="not-prose relative w-full overflow-hidden rounded-panel border bg-muted"
      ref={viewerRef}
      role="group"
    >
      <Scan name={pages[page] ?? ''} zoom={levels[level] ?? 100} />
      <Toolbar
        aria-label="Image"
        className="absolute inset-x-0 bottom-3 mx-auto justify-center print:hidden"
        variant="floating"
      >
        <PageControls onChange={changePage} value={page} />
        <ZoomControls onChange={changeLevel} value={level} />
      </Toolbar>
    </div>
  );
}

function IconButton({
  label,
  shortcut,
  ...props
}: { label: string; shortcut?: string } & Omit<
  ComponentProps<typeof Button>,
  'aria-label' | 'size'
>) {
  return (
    <TooltipTrigger>
      <Button aria-label={label} size="icon" {...props} />
      <Tooltip>
        {label} {shortcut === undefined ? null : <Kbd>{shortcut}</Kbd>}
      </Tooltip>
    </TooltipTrigger>
  );
}

function PageControls({ onChange, value }: StepProps) {
  return (
    <ToolbarGroup aria-label="Page">
      <IconButton
        isDisabled={value === 0}
        label="Previous page"
        onPress={() => onChange(value - 1)}
      >
        <Icon.ChevronLeft aria-hidden className="rtl:rotate-180" />
      </IconButton>
      <IconButton
        isDisabled={value === pages.length - 1}
        label="Next page"
        onPress={() => onChange(value + 1)}
      >
        <Icon.ChevronRight aria-hidden className="rtl:rotate-180" />
      </IconButton>
    </ToolbarGroup>
  );
}

// Stands in for a scanned page.
function Scan({ name, zoom }: { name: string; zoom: number }) {
  return (
    <svg
      aria-label={`Scanned page: ${name}`}
      className="h-72 w-full"
      role="img"
      viewBox="0 0 320 200"
    >
      <g transform={`translate(160 90) scale(${String(zoom / 100)})`}>
        <rect
          className="fill-background stroke-border"
          height="140"
          width="104"
          x="-52"
          y="-70"
        />
        <text
          className="fill-foreground text-[10px]"
          textAnchor="middle"
          y="-48"
        >
          {name}
        </text>
        <path
          className="stroke-muted-foreground"
          d="M-38-32h76M-38-18h64M-38-4h76M-38 10h52M-38 24h70M-38 38h60"
        />
      </g>
    </svg>
  );
}

// Only while focus is in the viewer, so typing elsewhere never zooms.
function useZoomKeys(
  ref: RefObject<HTMLElement | null>,
  onStep: (step: number) => void,
) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === '-') onStep(-1);
    else if (event.key === '+' || event.key === '=') onStep(1);
  });
  useEffect(() => {
    const viewer = ref.current;
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    viewer?.addEventListener('keydown', listener);
    return () => viewer?.removeEventListener('keydown', listener);
  }, [ref]);
}

function ZoomControls({ onChange, value }: StepProps) {
  const percent = `${String(levels[value])}%`;
  return (
    <ToolbarGroup aria-label="Zoom">
      <IconButton
        isDisabled={value === 0}
        label="Zoom out"
        onPress={() => onChange(value - 1)}
        shortcut="-"
      >
        <Icon.Minus aria-hidden />
      </IconButton>
      <DropdownMenuTrigger>
        <Button aria-label={`${percent} zoom`}>{percent}</Button>
        <DropdownMenu onAction={(key) => onChange(Number(key))}>
          {levels.map((level, index) => (
            <DropdownMenuItem id={String(index)} key={level}>
              {`${String(level)}%`}
            </DropdownMenuItem>
          ))}
        </DropdownMenu>
      </DropdownMenuTrigger>
      <IconButton
        isDisabled={value === levels.length - 1}
        label="Zoom in"
        onPress={() => onChange(value + 1)}
        shortcut="+"
      >
        <Icon.Plus aria-hidden />
      </IconButton>
    </ToolbarGroup>
  );
}
