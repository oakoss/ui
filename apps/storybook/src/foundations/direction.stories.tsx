import { parseDate } from '@internationalized/date';
import { Calendar } from '@oakoss/ui/components/ui/inputs/calendar';
import { Switch } from '@oakoss/ui/components/ui/inputs/switch';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
} from '@oakoss/ui/components/ui/navigation/breadcrumb';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '@oakoss/ui/components/ui/navigation/pagination';
import { SidebarMenuSub } from '@oakoss/ui/components/ui/navigation/sidebar/sidebar-menu';
import { expect } from 'storybook/test';

import preview from '../../.storybook/preview';

const meta = preview.meta({ title: 'Foundations/Direction' });

// Where each element sits in its part of the page, and which way it's turned.
function layoutOf(parts: Element) {
  const page = parts.getBoundingClientRect();
  return Array.from(parts.querySelectorAll(':not(template)'), (element) => {
    const { left, width } = element.getBoundingClientRect();
    const { rotate, translate } = getComputedStyle(element);
    const place = `${Math.round(left - page.left)} ${Math.round(width)}`;
    return `${element.tagName} ${place} ${rotate} ${translate}`;
  });
}

function Parts({ name }: { name: string }) {
  return (
    <div className="flex w-80 flex-col gap-4" data-parts>
      <Switch defaultSelected>Alerts</Switch>
      <Calendar
        aria-label={`Trip ${name}`}
        defaultValue={parseDate('2026-03-14')}
      />
      <Pagination label={`Pages ${name}`}>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious href="#previous" />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext href="#next" />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
      <Breadcrumb aria-label={`Trail ${name}`}>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="#home">Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbPage>Trips</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <SidebarMenuSub>
        <li>One</li>
      </SidebarMenuSub>
    </div>
  );
}

const dirs = [undefined, 'ltr', 'rtl'];
const nestings = dirs.flatMap((outer) =>
  dirs.flatMap((middle) => dirs.map((inner) => [outer, middle, inner])),
);

// Stories run unbuilt, where :dir() works, so it says what each should match.
export const NearestDir = meta.story({
  play: async ({ canvas, canvasElement }) => {
    const texts = canvas.getAllByText('Text');
    // Storybook's own dir, so a nesting with none runs in a page with none.
    const around = [...document.querySelectorAll('[dir]')]
      .filter((element) => element.contains(canvasElement))
      .map((element) => [element, element.getAttribute('dir') ?? ''] as const);
    for (const [element] of around) element.removeAttribute('dir');
    const matched = texts.map((text) => {
      const { order, zIndex } = getComputedStyle(text);
      return [text.title, order === '1', zIndex === '10'];
    });
    const expected = texts.map((text) => {
      const isRtl = text.matches(':dir(rtl)');
      return [text.title, !isRtl, isRtl];
    });
    for (const [element, dir] of around) element.setAttribute('dir', dir);
    await expect(matched).toHaveLength(27);
    await expect(matched).toEqual(expected);
  },
  render: () => (
    <>
      {nestings.map(([outer, middle, inner]) => {
        const name = [outer, middle, inner].map((dir) => dir ?? 'none');
        return (
          <div dir={outer} key={name.join(' ')}>
            <div dir={middle}>
              <p
                className="ltr:order-1 rtl:z-10"
                dir={inner}
                title={name.join(' ')}
              >
                Text
              </p>
            </div>
          </div>
        );
      })}
    </>
  ),
});

// A part of a page that runs the other way looks as it would in a page of its
// own, whichever way the page around it runs.
export const MixedDirections = meta.story({
  play: async () => {
    const layouts = Array.from(
      document.querySelectorAll('[data-parts]'),
      layoutOf,
    );
    await expect(layouts).toHaveLength(4);
    await expect(layouts[1]).toEqual(layouts[0]);
    await expect(layouts[3]).toEqual(layouts[2]);
    await expect(layouts[2]).not.toEqual(layouts[0]);
  },
  render: () => (
    <div className="flex flex-wrap gap-8">
      <div dir="ltr">
        <Parts name="1" />
      </div>
      <div dir="rtl">
        <div dir="ltr">
          <Parts name="2" />
        </div>
      </div>
      <div dir="rtl">
        <Parts name="3" />
      </div>
      <div dir="ltr">
        <div dir="rtl">
          <Parts name="4" />
        </div>
      </div>
    </div>
  ),
});
