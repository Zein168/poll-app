const MIN_SCROLL_VALUE = 0;

type ScrollStart = {
  startY: number;
  startScrollTop: number;
};

/** Calculates the question scrollbar thumb position from the list scroll state. */
export function updateScrollbar(
  list: HTMLDivElement,
  track: HTMLDivElement,
  thumb: HTMLDivElement
): number {
  const maxScroll = list.scrollHeight - list.clientHeight;
  const maxThumbTop = track.clientHeight - thumb.offsetHeight;
  return getThumbTop(list.scrollTop, maxScroll, maxThumbTop);
}

/** Returns the thumb position for the current list scroll position. */
function getThumbTop(scrollTop: number, maxScroll: number, maxThumbTop: number): number {
  return maxScroll > MIN_SCROLL_VALUE
    ? (scrollTop / maxScroll) * maxThumbTop
    : MIN_SCROLL_VALUE;
}

/** Captures the initial pointer and scroll positions for dragging. */
export function startDragging(
  event: PointerEvent,
  list: HTMLDivElement
): ScrollStart {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  event.preventDefault();
  return { startY: event.clientY, startScrollTop: list.scrollTop };
}

/** Moves the question list according to the scrollbar thumb drag. */
export function onDrag(
  event: PointerEvent,
  list: HTMLDivElement,
  track: HTMLDivElement,
  thumb: HTMLDivElement,
  startY: number,
  startScrollTop: number
): number {
  const maxScroll = list.scrollHeight - list.clientHeight;
  const maxThumbTop = track.clientHeight - thumb.offsetHeight;
  if (!canDragThumb(maxScroll, maxThumbTop)) return MIN_SCROLL_VALUE;
  const thumbTop = calculateDraggedThumbTop(event, maxScroll, maxThumbTop, startY, startScrollTop);
  list.scrollTop = getListScrollTop(thumbTop, maxThumbTop, maxScroll);
  return thumbTop;
}

/** Checks whether both the list and its scrollbar thumb can move. */
function canDragThumb(maxScroll: number, maxThumbTop: number): boolean {
  return maxScroll > MIN_SCROLL_VALUE && maxThumbTop > MIN_SCROLL_VALUE;
}

/** Calculates the scrollbar thumb position after pointer movement. */
function calculateDraggedThumbTop(
  event: PointerEvent,
  maxScroll: number,
  maxThumbTop: number,
  startY: number,
  startScrollTop: number
): number {
  const delta = event.clientY - startY;
  const initialTop = (startScrollTop / maxScroll) * maxThumbTop;
  const pointerOffset = (delta / maxThumbTop) * maxThumbTop;
  return Math.max(MIN_SCROLL_VALUE, Math.min(maxThumbTop, initialTop + pointerOffset));
}

/** Converts a thumb position to the corresponding list scroll position. */
function getListScrollTop(thumbTop: number, maxThumbTop: number, maxScroll: number): number {
  return (thumbTop / maxThumbTop) * maxScroll;
}

/** Scrolls the question list to its bottom after the view has rendered. */
export function scrollToNewQuestion(element?: HTMLDivElement): void {
  requestAnimationFrame(() => requestAnimationFrame(() => scrollElementToBottom(element)));
}

/** Scrolls an existing question list to its bottom. */
function scrollElementToBottom(element?: HTMLDivElement): void {
  element?.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
}
