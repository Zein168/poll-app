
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