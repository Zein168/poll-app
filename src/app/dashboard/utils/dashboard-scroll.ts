export const MIN_SCROLL_VALUE = 0;

const HORIZONTAL_THUMB_LENGTH = 46;
const SURVEY_CARD_GAP = 8;

export type ScrollElements = {
  list: HTMLDivElement;
  track: HTMLDivElement;
  thumb: HTMLDivElement;
};

export type EndingSoonScrollElements = {
  list: HTMLDivElement;
  track: HTMLDivElement;
  thumb: HTMLDivElement;
};

export type ScrollbarMetrics = {
  thumbTop: number;
  hasOverflow: boolean;
};

export type EndingSoonScrollbarMetrics = {
  thumbWidth: number;
  thumbLeft: number;
  hasOverflow: boolean;
};

/**
 * Chooses the dominant horizontal or vertical wheel movement.
 * @param {WheelEvent} event - Wheel event whose deltas are compared.
 * @returns {number} The dominant wheel delta.
 */
export function getWheelDelta(event: WheelEvent): number {
  return Math.abs(event.deltaX) > Math.abs(event.deltaY)
    ? event.deltaX
    : event.deltaY;
}

/**
 * Calculates the next horizontal position for the ending-soon cards.
 * @param {HTMLElement} list - Scrollable ending-soon card list.
 * @param {number} delta - Wheel movement used to choose a scroll direction.
 * @returns {number | null} The next scroll position, or null when scrolling is unavailable.
 */
export function getSurveyCardScrollTarget(list: HTMLElement, delta: number): number | null {
  const card = list.querySelector<HTMLElement>('.dashboard__survey-card');
  if (!delta || !card || list.scrollWidth <= list.clientWidth) return null;
  const distance = card.offsetWidth + SURVEY_CARD_GAP;
  const maxScroll = list.scrollWidth - list.clientWidth;
  const target = Math.max(
    MIN_SCROLL_VALUE,
    Math.min(maxScroll, list.scrollLeft + Math.sign(delta) * distance)
  );
  return target === list.scrollLeft ? null : target;
}

/**
 * Calculates the horizontal thumb size, position, and overflow state.
 * @param {EndingSoonScrollElements} elements - Ending-soon list, track, and thumb elements.
 * @returns {EndingSoonScrollbarMetrics} Calculated thumb dimensions and overflow state.
 */
export function getEndingSoonScrollbarMetrics(
  { list, track }: EndingSoonScrollElements
): EndingSoonScrollbarMetrics {
  const maxScroll = list.scrollWidth - list.clientWidth;
  const thumbWidth = getEndingSoonThumbWidth(track);
  const thumbLeft = getEndingSoonThumbLeft(list, track, thumbWidth, maxScroll);
  return { thumbWidth, thumbLeft, hasOverflow: maxScroll > MIN_SCROLL_VALUE };
}

/**
 * Returns the horizontal thumb width, capped by the available track width and configured maximum.
 * @param {HTMLElement} track - Track that contains the horizontal thumb.
 * @returns {number} Horizontal thumb width in pixels.
 */
function getEndingSoonThumbWidth(track: HTMLElement): number {
  return Math.min(track.clientWidth, HORIZONTAL_THUMB_LENGTH);
}

/**
 * Calculates the horizontal thumb offset from the current scroll position.
 * @param {HTMLElement} list - Horizontally scrollable list.
 * @param {HTMLElement} track - Track that contains the thumb.
 * @param {number} thumbWidth - Current thumb width in pixels.
 * @param {number} maxScroll - Maximum horizontal list scroll distance.
 * @returns {number} Thumb offset from the left edge of the track in pixels.
 */
function getEndingSoonThumbLeft(
  list: HTMLElement,
  track: HTMLElement,
  thumbWidth: number,
  maxScroll: number
): number {
  if (maxScroll <= MIN_SCROLL_VALUE) return MIN_SCROLL_VALUE;
  const maxThumbLeft = track.clientWidth - thumbWidth;
  return (list.scrollLeft / maxScroll) * maxThumbLeft;
}

/**
 * Calculates the vertical thumb position and overflow state from the list dimensions.
 * @param {ScrollElements} elements - List, track, and thumb elements.
 * @returns {ScrollbarMetrics} Calculated thumb position and overflow state.
 */
export function getScrollbarMetrics(
  { list, track, thumb }: ScrollElements
): ScrollbarMetrics {
  const maxScroll = list.scrollHeight - list.clientHeight;
  const maxThumbTop = track.clientHeight - thumb.offsetHeight;
  const thumbTop = maxScroll > MIN_SCROLL_VALUE
    ? (list.scrollTop / maxScroll) * maxThumbTop
    : MIN_SCROLL_VALUE;
  return { thumbTop, hasOverflow: maxScroll > MIN_SCROLL_VALUE };
}

/**
 * Calculates the vertical list scroll position for a pointer drag.
 * @param {PointerEvent} event - Current pointer movement event.
 * @param {ScrollElements} elements - List, track, and thumb elements.
 * @param {number} startY - Pointer Y position when dragging began.
 * @param {number} startScrollTop - List scroll position when dragging began.
 * @returns {number | null} New list scroll position, or null when the thumb cannot move.
 */
export function getDraggedScrollTop(
  event: PointerEvent,
  { list, track, thumb }: ScrollElements,
  startY: number,
  startScrollTop: number
): number | null {
  const maxScroll = list.scrollHeight - list.clientHeight;
  const maxThumbTop = track.clientHeight - thumb.offsetHeight;
  if (maxThumbTop <= MIN_SCROLL_VALUE || maxScroll <= MIN_SCROLL_VALUE) return null;
  const delta = event.clientY - startY;
  return startScrollTop + (delta / maxThumbTop) * maxScroll;
}

/**
 * Calculates the horizontal list scroll position for a pointer drag.
 * @param {PointerEvent} event - Current pointer movement event.
 * @param {EndingSoonScrollElements} elements - List, track, and thumb elements.
 * @param {number} startX - Pointer X position when dragging began.
 * @param {number} startScrollLeft - List scroll position when dragging began.
 * @returns {number | null} New list scroll position, or null when the thumb cannot move.
 */
export function getDraggedScrollLeft(
  event: PointerEvent,
  { list, track, thumb }: EndingSoonScrollElements,
  startX: number,
  startScrollLeft: number
): number | null {
  const maxScroll = list.scrollWidth - list.clientWidth;
  const maxThumbLeft = track.clientWidth - thumb.offsetWidth;
  if (maxThumbLeft <= MIN_SCROLL_VALUE || maxScroll <= MIN_SCROLL_VALUE) return null;
  const delta = event.clientX - startX;
  return startScrollLeft + (delta / maxThumbLeft) * maxScroll;
}
