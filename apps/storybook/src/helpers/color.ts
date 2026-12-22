// A CSS color value as the browser computes it, such as an rgb() string.
export function computedColor(value: string, root: Element = document.body) {
  const probe = document.createElement('span');
  probe.style.color = value;
  root.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

// WCAG contrast of the first color drawn over the second, drawn over the
// page, in any syntax the browser parses. Translucent colors are blended as
// painted, so a transparent fill measures as the color beneath it.
export function contrast(top: string, bottom: string) {
  const context = canvas();
  for (const color of ['white', page(), bottom]) paint(context, color);
  const under = luminance(pixel(context));
  paint(context, top);
  const over = luminance(pixel(context));
  const [light = 0, dark = 0] = [over, under].toSorted((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

// An element's computed background as flatColor paints it.
export function flatBackground(element: Element) {
  return flatColor(getComputedStyle(element).backgroundColor);
}

// A color painted over the page, translucent ones included, in
// paintedColor's "r,g,b", so it compares with a screenshot.
export function flatColor(color: string) {
  const context = canvas();
  for (const layer of ['white', page(), color]) paint(context, layer);
  const [r = 0, g = 0, b = 0] = pixel(context);
  return `${r},${g},${b}`;
}

// A CSS variable's color as the browser computes it. An undefined one throws:
// it would resolve to the inherited color, which the component's own broken
// style often falls back to as well.
export function tokenColor(variable: string, root: Element = document.body) {
  if (getComputedStyle(root).getPropertyValue(variable) === '') {
    throw new Error(`${variable} is not defined`);
  }
  return computedColor(`var(${variable})`, root);
}

function canvas() {
  const context = document
    .createElement('canvas')
    .getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No canvas');
  return context;
}

function luminance([r = 0, g = 0, b = 0]: Uint8ClampedArray) {
  const [red = 0, green = 0, blue = 0] = [r, g, b].map((channel) => {
    const value = channel / 255;
    return value <= 0.04 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function page() {
  return getComputedStyle(document.body).backgroundColor;
}

function paint(context: CanvasRenderingContext2D, color: string) {
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
}

function pixel(context: CanvasRenderingContext2D) {
  return context.getImageData(0, 0, 1, 1).data;
}
