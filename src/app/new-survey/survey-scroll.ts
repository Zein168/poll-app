const MIN_SCROLL_VALUE = 0;
const MIN_THUMB_HEIGHT = 30;

type ScrollStart = {
  startY: number;
  startScrollTop: number;
};

type AnswerElements = {
  list: HTMLDivElement;
  track: HTMLDivElement;
  thumb: HTMLDivElement;
};

type AnswerScrollbarMetrics = {
  thumbHeight: number;
  thumbTop: number;
  hasOverflow: boolean;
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

/** Finds the answer list, track, and thumb for a question in the DOM. */
export function getAnswerElements(questionId: number): AnswerElements | null {
  const wrapper = document.querySelector<HTMLElement>(`[data-question-id="${questionId}"]`);
  return wrapper ? findAnswerElements(wrapper) : null;
}

/** Finds all answer scrollbar elements inside one question wrapper. */
function findAnswerElements(wrapper: HTMLElement): AnswerElements | null {
  const list = queryElement<HTMLDivElement>(wrapper, '.new-survey__answer-list');
  const track = queryElement<HTMLDivElement>(wrapper, '.new-survey__answer-scroll-track');
  const thumb = queryElement<HTMLDivElement>(wrapper, '.new-survey__answer-scroll-thumb');
  return list && track && thumb ? { list, track, thumb } : null;
}

/** Finds a typed element inside the given DOM container. */
function queryElement<T extends HTMLElement>(container: ParentNode, selector: string): T | null {
  return container.querySelector<T>(selector);
}

/** Updates the answer scrollbar thumb size, position, and visibility. */
export function updateAnswerScrollbar(questionId: number): void {
  const elements = getAnswerElements(questionId);
  if (!elements) return;
  applyAnswerScrollbarMetrics(elements, getAnswerScrollbarMetrics(elements));
}

/** Calculates answer scrollbar dimensions and overflow state. */
function getAnswerScrollbarMetrics({ list, track }: AnswerElements): AnswerScrollbarMetrics {
  const maxScroll = list.scrollHeight - list.clientHeight;
  const ratio = list.clientHeight / list.scrollHeight;
  const thumbHeight = Math.max(MIN_THUMB_HEIGHT, track.clientHeight * ratio);
  const boundedHeight = Math.min(thumbHeight, track.clientHeight);
  const maxThumbTop = track.clientHeight - boundedHeight;
  const thumbTop = getThumbTop(list.scrollTop, maxScroll, maxThumbTop);
  return { thumbHeight: boundedHeight, thumbTop, hasOverflow: maxScroll > MIN_SCROLL_VALUE };
}

/** Applies calculated answer scrollbar dimensions and visibility. */
function applyAnswerScrollbarMetrics(
  { track, thumb }: AnswerElements,
  metrics: AnswerScrollbarMetrics
): void {
  thumb.style.height = `${metrics.thumbHeight}px`;
  thumb.style.top = `${metrics.thumbTop}px`;
  track.style.visibility = metrics.hasOverflow ? 'visible' : 'hidden';
}

/** Captures the initial pointer and scroll positions for an answer list. */
export function startAnswerDragging(
  event: PointerEvent,
  questionId: number
): (ScrollStart & { questionId: number }) | null {
  const elements = getAnswerElements(questionId);
  if (!elements) return null;
  event.preventDefault();
  return { questionId, startY: event.clientY, startScrollTop: elements.list.scrollTop };
}

/** Moves the answer list and refreshes its scrollbar while dragging. */
export function onAnswerDrag(
  questionId: number,
  event: PointerEvent,
  startY: number,
  startScrollTop: number
): void {
  const elements = getAnswerElements(questionId);
  if (!elements || !canScrollAnswers(elements)) return;
  moveAnswerList(elements, event, startY, startScrollTop);
  updateAnswerScrollbar(questionId);
}

/** Checks whether an answer list has enough room to scroll. */
function canScrollAnswers({ list, track, thumb }: AnswerElements): boolean {
  const maxScroll = list.scrollHeight - list.clientHeight;
  const maxThumbTop = track.clientHeight - thumb.offsetHeight;
  return canDragThumb(maxScroll, maxThumbTop);
}

/** Applies the pointer movement to the answer list scroll position. */
function moveAnswerList(
  { list, track, thumb }: AnswerElements,
  event: PointerEvent,
  startY: number,
  startScrollTop: number
): void {
  const maxScroll = list.scrollHeight - list.clientHeight;
  const maxThumbTop = track.clientHeight - thumb.offsetHeight;
  const delta = event.clientY - startY;
  list.scrollTop = startScrollTop + (delta / maxThumbTop) * maxScroll;
}
