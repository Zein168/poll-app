
/** Calculates the question scrollbar thumb position from the list scroll state. */
export function updateScrollbar(
  list: HTMLDivElement,
  track: HTMLDivElement,
  thumb: HTMLDivElement
): number {
  const maxScroll = list.scrollHeight - list.clientHeight;
  const thumbHeight = thumb.offsetHeight;
  const maxThumbTop = track.clientHeight - thumbHeight;

  return maxScroll > 0
    ? (list.scrollTop / maxScroll) * maxThumbTop
    : 0;
}

/** Captures the initial pointer and scroll positions for dragging. */
export function startDragging(
  event: PointerEvent,
  list: HTMLDivElement
): { startY: number; startScrollTop: number } {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  event.preventDefault();

  return {
    startY: event.clientY,
    startScrollTop: list.scrollTop
  };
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

  if (maxScroll <= 0 || maxThumbTop <= 0) return 0;

  const delta = event.clientY - startY;

  const thumbTop = Math.max(
    0,
    Math.min(
      maxThumbTop,
      (startScrollTop / maxScroll) * maxThumbTop +
      (delta / maxThumbTop) * maxThumbTop
    )
  );

  list.scrollTop = (thumbTop / maxThumbTop) * maxScroll;

  return thumbTop;
}

/** Scrolls the question list to its bottom after the view has rendered. */
export function scrollToNewQuestion(
  element?: HTMLDivElement
): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (element) {
        element.scrollTo({
          top: element.scrollHeight,
          behavior: 'smooth'
        });
      }
    });
  });
}

/** Finds the answer list, track, and thumb for a question in the DOM. */
export function getAnswerElements(questionId: number) {
  const wrapper = document.querySelector(
    `[data-question-id="${questionId}"]`
  );

  if (!wrapper) return null;

  const list = wrapper.querySelector(
    '.new-survey__answer-list'
  ) as HTMLDivElement | null;

  const track = wrapper.querySelector(
    '.new-survey__answer-scroll-track'
  ) as HTMLDivElement | null;

  const thumb = wrapper.querySelector(
    '.new-survey__answer-scroll-thumb'
  ) as HTMLDivElement | null;

  if (!list || !track || !thumb) return null;

  return { list, track, thumb };
}

/** Updates the answer scrollbar thumb size, position, and visibility. */
export function updateAnswerScrollbar(questionId: number): void {
  const elements = getAnswerElements(questionId);
  if (!elements) return;

  const { list, track, thumb } = elements;
  const maxScroll = list.scrollHeight - list.clientHeight;
  const ratio = list.clientHeight / list.scrollHeight;
  const thumbHeight = Math.max(30, track.clientHeight * ratio);
  thumb.style.height = `${Math.min(thumbHeight, track.clientHeight)}px`;
  const maxThumbTop = track.clientHeight - thumb.offsetHeight;

  thumb.style.top = `${
    maxScroll > 0
      ? (list.scrollTop / maxScroll) * maxThumbTop
      : 0
  }px`;

  track.style.visibility = maxScroll > 0 ? 'visible' : 'hidden';
}

/** Captures the initial pointer and scroll positions for an answer list. */
export function startAnswerDragging(
  event: PointerEvent,
  questionId: number
): { questionId: number; startY: number; startScrollTop: number } | null {
  const elements = getAnswerElements(questionId);
  if (!elements) return null;

  event.preventDefault();

  return {
    questionId,
    startY: event.clientY,
    startScrollTop: elements.list.scrollTop
  };
}

/** Moves the answer list and refreshes its scrollbar while dragging. */
export function onAnswerDrag(
  questionId: number,
  event: PointerEvent,
  startY: number,
  startScrollTop: number
): void {
  const elements = getAnswerElements(questionId);
  if (!elements) return;

  const { list, track, thumb } = elements;

  const maxScroll = list.scrollHeight - list.clientHeight;
  const maxThumbTop = track.clientHeight - thumb.offsetHeight;

  if (maxScroll <= 0 || maxThumbTop <= 0) return;

  const delta = event.clientY - startY;

  list.scrollTop =
    startScrollTop + (delta / maxThumbTop) * maxScroll;

  updateAnswerScrollbar(questionId);
}
