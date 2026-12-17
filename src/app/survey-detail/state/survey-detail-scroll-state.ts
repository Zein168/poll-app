const MIN_SCROLL_VALUE = 0;

export class SurveyDetailScrollState {
  private isQuestionsDragging: boolean = false;
  private questionsDragStartY: number = MIN_SCROLL_VALUE;
  private questionsDragStartScrollTop: number = MIN_SCROLL_VALUE;
  private isResultsDragging: boolean = false;
  private resultsDragStartY: number = MIN_SCROLL_VALUE;
  private resultsDragStartScrollTop: number = MIN_SCROLL_VALUE;

  /**
   * Recalculates the custom question-list scrollbar from its scroll dimensions.
   * @param {HTMLDivElement | undefined} list - Scrollable question list, when available.
   * @param {HTMLDivElement | undefined} track - Question scrollbar track, when available.
   * @param {HTMLDivElement | undefined} thumb - Question scrollbar thumb, when available.
   * @returns {void} No value.
   */
  updateQuestionsScrollbar(
    list?: HTMLDivElement,
    track?: HTMLDivElement,
    thumb?: HTMLDivElement
  ): void {
    if (!list || !track || !thumb) return;

    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    thumb.style.top = maxScroll > MIN_SCROLL_VALUE && maxThumbTop > MIN_SCROLL_VALUE
      ? `${(list.scrollTop / maxScroll) * maxThumbTop}px`
      : '0px';
    track.style.visibility = maxScroll > MIN_SCROLL_VALUE ? 'visible' : 'hidden';
  }

  /**
   * Starts dragging the survey-question scrollbar thumb.
   * @param {PointerEvent} event - Pointer event that starts the drag.
   * @param {HTMLDivElement | undefined} list - Scrollable question list, when available.
   * @returns {void} No value.
   */
  startQuestionsDragging(event: PointerEvent, list?: HTMLDivElement): void {
    if (!list) return;
    this.isQuestionsDragging = true;
    this.questionsDragStartY = event.clientY;
    this.questionsDragStartScrollTop = list.scrollTop;
    event.preventDefault();
  }

  /**
   * Moves the question list while its scrollbar thumb is being dragged.
   * @param {PointerEvent} event - Current pointer movement event.
   * @param {HTMLDivElement | undefined} list - Scrollable question list, when available.
   * @param {HTMLDivElement | undefined} track - Question scrollbar track, when available.
   * @param {HTMLDivElement | undefined} thumb - Question scrollbar thumb, when available.
   * @returns {void} No value.
   */
  onQuestionsThumbDrag(
    event: PointerEvent,
    list?: HTMLDivElement,
    track?: HTMLDivElement,
    thumb?: HTMLDivElement
  ): void {
    if (!this.isQuestionsDragging || !list || !track || !thumb) return;
    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    if (maxScroll <= MIN_SCROLL_VALUE || maxThumbTop <= MIN_SCROLL_VALUE) return;
    list.scrollTop = this.questionsDragStartScrollTop +
      ((event.clientY - this.questionsDragStartY) / maxThumbTop) * maxScroll;
  }

  /**
   * Stops dragging both scrollbars after pointer release or cancellation.
   * @returns {void} No value.
   */
  stopDragging(): void {
    this.isQuestionsDragging = false;
    this.isResultsDragging = false;
  }

  /**
   * Recalculates the custom results scrollbar from its scroll dimensions.
   * @param {boolean} showResults - Whether the results section is expanded.
   * @param {number} viewportWidth - Current viewport width in pixels.
   * @param {HTMLDivElement | undefined} list - Scrollable results list, when available.
   * @param {HTMLDivElement | undefined} track - Results scrollbar track, when available.
   * @param {HTMLDivElement | undefined} thumb - Results scrollbar thumb, when available.
   * @returns {void} No value.
   */
  updateResultsScrollbar(
    showResults: boolean,
    viewportWidth: number,
    list?: HTMLDivElement,
    track?: HTMLDivElement,
    thumb?: HTMLDivElement
  ): void {
    if (!list || !track || !thumb) return;

    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    thumb.style.top = maxScroll > MIN_SCROLL_VALUE && maxThumbTop > MIN_SCROLL_VALUE
      ? `${(list.scrollTop / maxScroll) * maxThumbTop}px`
      : '0px';
    const isCollapsedOnCompactLayout = viewportWidth <= 1200 && !showResults;
    track.style.visibility = maxScroll > MIN_SCROLL_VALUE && !isCollapsedOnCompactLayout
      ? 'visible'
      : 'hidden';
  }

  /**
   * Starts dragging the survey-results scrollbar thumb.
   * @param {PointerEvent} event - Pointer event that starts the drag.
   * @param {HTMLDivElement | undefined} list - Scrollable results list, when available.
   * @returns {void} No value.
   */
  startResultsDragging(event: PointerEvent, list?: HTMLDivElement): void {
    if (!list) return;
    this.isResultsDragging = true;
    this.resultsDragStartY = event.clientY;
    this.resultsDragStartScrollTop = list.scrollTop;
    event.preventDefault();
  }

  /**
   * Moves the results area while its scrollbar thumb is being dragged.
   * @param {PointerEvent} event - Current pointer movement event.
   * @param {HTMLDivElement | undefined} list - Scrollable results list, when available.
   * @param {HTMLDivElement | undefined} track - Results scrollbar track, when available.
   * @param {HTMLDivElement | undefined} thumb - Results scrollbar thumb, when available.
   * @returns {void} No value.
   */
  onResultsThumbDrag(
    event: PointerEvent,
    list?: HTMLDivElement,
    track?: HTMLDivElement,
    thumb?: HTMLDivElement
  ): void {
    if (!this.isResultsDragging || !list || !track || !thumb) return;
    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    if (maxScroll <= MIN_SCROLL_VALUE || maxThumbTop <= MIN_SCROLL_VALUE) return;
    list.scrollTop = this.resultsDragStartScrollTop +
      ((event.clientY - this.resultsDragStartY) / maxThumbTop) * maxScroll;
  }
}
