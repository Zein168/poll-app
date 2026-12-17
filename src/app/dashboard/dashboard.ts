import {
  afterNextRender,
  Component,
  ElementRef,
  HostListener,
  inject,
  Injector,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { NewSurvey } from '../new-survey/new-survey';
import { Supabase } from '../services/supabase';

type ScrollElements = {
  list: HTMLDivElement;
  track: HTMLDivElement;
  thumb: HTMLDivElement;
};

type EndingSoonScrollElements = {
  list: HTMLDivElement;
  track: HTMLDivElement;
  thumb: HTMLDivElement;
};

type DashboardSurvey = ReturnType<Supabase['surveys']>[number];

type ScrollbarMetrics = {
  thumbTop: number;
  hasOverflow: boolean;
};

type EndingSoonScrollbarMetrics = {
  thumbWidth: number;
  thumbLeft: number;
  hasOverflow: boolean;
};

const MIN_SCROLL_VALUE = 0;
const HORIZONTAL_THUMB_LENGTH = 46;
const MILLISECONDS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const MILLISECONDS_PER_DAY =
  MILLISECONDS_PER_SECOND * SECONDS_PER_MINUTE * MINUTES_PER_HOUR * HOURS_PER_DAY;
const ENDING_SOON_DAYS = 7;
const SURVEY_CARD_GAP = 8;
const MIDNIGHT = 0;
const NEXT_RENDER_DELAY_MS = 0;
const CURRENT_OR_FUTURE_DAY = 0;
const ONE_DAY = 1;

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, NewSurvey],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})

export class Dashboard implements OnInit, OnDestroy {
  private readonly supabase: Supabase = inject(Supabase);
  private readonly injector: Injector = inject(Injector);
  readonly isLoading = signal<boolean>(true);
  activeTab: 'active' | 'past' = 'active';
  categoryDropdownOpen: boolean = false;
  selectedCategory: string = '';
  readonly categories: string[] = [
    'All Surveys',
    'Team Activities',
    'Health & Wellness',
    'Gaming & Entertainment',
    'Education & Learning',
    'Lifestyle & Preferences',
    'Technology & Innovation',
  ];
  private readonly categoryValues: Record<string, string> = {
    'Team Activities': 'team-activities',
    'Health & Wellness': 'health-wellness',
    'Gaming & Entertainment': 'gaming-entertainment',
    'Education & Learning': 'education-learning',
    'Lifestyle & Preferences': 'lifestyle-preferences',
    'Technology & Innovation': 'technology-innovation',
  };
  categoryDropdownHovered: boolean = false;
  @ViewChild('surveyList') surveyList?: ElementRef<HTMLDivElement>;
  @ViewChild('scrollTrack') scrollTrack?: ElementRef<HTMLDivElement>;
  @ViewChild('scrollThumb') scrollThumb?: ElementRef<HTMLDivElement>;
  @ViewChild('endingSoonList') endingSoonList?: ElementRef<HTMLDivElement>;
  @ViewChild('endingSoonTrack') endingSoonTrack?: ElementRef<HTMLDivElement>;
  @ViewChild('endingSoonThumb') endingSoonThumb?: ElementRef<HTMLDivElement>;
  isDragging: boolean = false;
  isEndingSoonDragging: boolean = false;
  startY: number = MIN_SCROLL_VALUE;
  startScrollTop: number = MIN_SCROLL_VALUE;
  endingSoonStartX: number = MIN_SCROLL_VALUE;
  endingSoonStartScrollLeft: number = MIN_SCROLL_VALUE;
  showSurveyOverlay: boolean = false;

  /**
   * Loads surveys, then schedules the first scrollbar measurement.
   * @returns {Promise<void>} A promise that resolves after surveys are loaded and the measurement is scheduled.
   */
  async ngOnInit(): Promise<void> {
    try {
      await this.supabase.getSurveys();
    } finally {
      setTimeout(() => {
        this.isLoading.set(false);
        this.updateScrollbarAfterRender();
      }, NEXT_RENDER_DELAY_MS);
    }
  }

  /**
   * Returns the number of days between today and the survey end date.
   * @param {string} endDate - Survey end date to compare with today.
   * @returns {number} Day difference rounded up with `Math.ceil`; negative when the end date has passed.
   */
  getDaysUntil(endDate: string): number {
    const today = new Date();
    const end = new Date(endDate);

    today.setHours(MIDNIGHT, MIDNIGHT, MIDNIGHT, MIDNIGHT);
    end.setHours(MIDNIGHT, MIDNIGHT, MIDNIGHT, MIDNIGHT);

    return Math.ceil(
      (end.getTime() - today.getTime()) / MILLISECONDS_PER_DAY
    );
  }

  /**
   * Returns surveys matching the selected status tab and category.
   * @returns {DashboardSurvey[]} Loaded surveys that match the current filters.
   */
  get filteredSurveys(): DashboardSurvey[] {
    return this.supabase.surveys().filter(
      survey =>
        this.isSurveyInSelectedTab(survey.end_date) &&
        this.matchesSelectedCategory(survey.categories)
    );
  }

  /**
   * Maps wheel movement to horizontal scrolling in the card row.
   * @param {WheelEvent} event - Wheel event from the ending-soon card list.
   * @returns {void} No value.
   */
  scrollSurveyCards(event: WheelEvent): void {
    const list = event.currentTarget as HTMLElement;
    const delta = this.getWheelDelta(event);
    const target = this.getSurveyCardScrollTarget(list, delta);
    if (target === null) return;
    event.preventDefault();
    list.scrollTo({ left: target, behavior: 'smooth' });
  }

  /**
   * Chooses the dominant horizontal or vertical wheel movement.
   * @param {WheelEvent} event - Wheel event whose deltas are compared.
   * @returns {number} The dominant wheel delta.
   */
  private getWheelDelta(event: WheelEvent): number {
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
  private getSurveyCardScrollTarget(list: HTMLElement, delta: number): number | null {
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
   * Checks whether a survey belongs in the currently selected status tab.
   * @param {string | null} endDate - Survey end date, or null if no date is set.
   * @returns {boolean} Whether the survey belongs in the active tab.
   */
  private isSurveyInSelectedTab(endDate: string | null): boolean {
    if (!endDate) return this.activeTab === 'active';
    const days = this.getDaysUntil(endDate);
    return this.activeTab === 'active'
      ? days >= CURRENT_OR_FUTURE_DAY
      : days < CURRENT_OR_FUTURE_DAY;
  }

  /**
   * Checks whether a survey matches the selected category.
   * @param {string | null} category - Stored survey category value, or null.
   * @returns {boolean} Whether the survey matches the selected category.
   */
  private matchesSelectedCategory(category: string | null): boolean {
    if (!this.selectedCategory || this.selectedCategory === 'All Surveys') return true;
    return category === this.categoryValues[this.selectedCategory];
  }

  /**
   * Opens or closes the category dropdown.
   * @returns {void} No value.
   */
  toggleCategoryDropdown(): void {
    this.categoryDropdownOpen = !this.categoryDropdownOpen;
  }

  /**
   * Selects a category and closes the dropdown.
   * @param {string} category - Category label to select.
   * @returns {void} No value.
   */
  selectCategory(category: string): void {
    this.selectedCategory = category;
    this.categoryDropdownOpen = false;
    this.updateScrollbarAfterRender();
  }

  /**
   * Changes the active survey tab and refreshes the list scrollbar.
   * @param {'active' | 'past'} tab - Status tab to activate.
   * @returns {void} No value.
   */
  setActiveTab(tab: 'active' | 'past'): void {
    this.activeTab = tab;
    this.updateScrollbarAfterRender();
  }

  /**
   * Returns surveys whose end dates fall within the next seven days.
   * @returns {DashboardSurvey[]} Surveys ending today or within the next seven days.
   */
  get endingSoonSurveys(): DashboardSurvey[] {
    return this.supabase.surveys()
      .filter(survey => this.isEndingSoonSurvey(survey))
      .sort((first, second) => first.end_date.localeCompare(second.end_date));
  }

  /**
   * Checks whether a survey has an end date within the next seven days.
   * @param {DashboardSurvey} survey - Survey to check.
   * @returns {boolean} Whether the survey ends today or within the next seven days.
   */
  private isEndingSoonSurvey(
    survey: DashboardSurvey
  ): survey is DashboardSurvey & { end_date: string } {
    if (!survey.end_date) return false;
    const days = this.getDaysUntil(survey.end_date);
    return days >= CURRENT_OR_FUTURE_DAY && days <= ENDING_SOON_DAYS;
  }

  /**
   * Updates scrollbar position and visibility from the list dimensions.
   * @returns {void} No value.
   */
  updateScrollbar(): void {
    const elements = this.getScrollElements();
    if (!elements) return;
    const metrics = this.getScrollbarMetrics(elements);
    this.applyScrollbarMetrics(elements, metrics);
  }

  /**
   * Updates the horizontal indicator from the ending-soon list dimensions.
   * @returns {void} No value.
   */
  updateEndingSoonScrollbar(): void {
    const elements = this.getEndingSoonScrollElements();
    if (!elements) return;
    const metrics = this.getEndingSoonScrollbarMetrics(elements);
    elements.thumb.style.width = `${metrics.thumbWidth}px`;
    elements.thumb.style.left = `${metrics.thumbLeft}px`;
    elements.track.classList.toggle('visible', metrics.hasOverflow);
  }

  /**
   * Returns the ending-soon list and its horizontal indicator elements.
   * @returns {EndingSoonScrollElements | null} Scroll elements, or null if any view reference is missing.
   */
  private getEndingSoonScrollElements(): EndingSoonScrollElements | null {
    if (!this.endingSoonList || !this.endingSoonTrack || !this.endingSoonThumb) return null;
    return {
      list: this.endingSoonList.nativeElement,
      track: this.endingSoonTrack.nativeElement,
      thumb: this.endingSoonThumb.nativeElement,
    };
  }

  /**
   * Calculates the horizontal thumb size, position, and overflow state.
   * @param {EndingSoonScrollElements} elements - Ending-soon list, track, and thumb elements.
   * @returns {EndingSoonScrollbarMetrics} Calculated thumb dimensions and overflow state.
   */
  private getEndingSoonScrollbarMetrics(
    { list, track }: EndingSoonScrollElements
  ): EndingSoonScrollbarMetrics {
    const maxScroll = list.scrollWidth - list.clientWidth;
    const thumbWidth = this.getEndingSoonThumbWidth(track);
    const thumbLeft = this.getEndingSoonThumbLeft(list, track, thumbWidth, maxScroll);
    return { thumbWidth, thumbLeft, hasOverflow: maxScroll > MIN_SCROLL_VALUE };
  }

  /**
   * Returns the horizontal thumb width, capped by the available track width and configured maximum.
   * @param {HTMLElement} track - Track that contains the horizontal thumb.
   * @returns {number} Horizontal thumb width in pixels.
   */
  private getEndingSoonThumbWidth(track: HTMLElement): number {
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
  private getEndingSoonThumbLeft(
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
   * Calculates the thumb position and overflow state from the list dimensions.
   * @param {ScrollElements} elements - List, track, and thumb elements.
   * @returns {ScrollbarMetrics} Calculated thumb position and overflow state.
   */
  private getScrollbarMetrics({ list, track, thumb }: ScrollElements): ScrollbarMetrics {
    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    const thumbTop = maxScroll > MIN_SCROLL_VALUE
      ? (list.scrollTop / maxScroll) * maxThumbTop
      : MIN_SCROLL_VALUE;
    return { thumbTop, hasOverflow: maxScroll > MIN_SCROLL_VALUE };
  }

  /**
   * Applies calculated scrollbar metrics to the custom scrollbar elements.
   * @param {ScrollElements} elements - List, track, and thumb elements to update.
   * @param {ScrollbarMetrics} metrics - Calculated position and overflow state.
   * @returns {void} No value.
   */
  private applyScrollbarMetrics(elements: ScrollElements, metrics: ScrollbarMetrics): void {
    elements.thumb.style.top = `${metrics.thumbTop}px`;
    elements.track.style.visibility = metrics.hasOverflow ? 'visible' : 'hidden';
  }

  /**
   * Recalculates both scrollbar thumbs after the viewport is resized.
   * @returns {void} No value.
   */
  @HostListener('window:resize')
  onWindowResize(): void {
    this.updateScrollbar();
    this.updateEndingSoonScrollbar();
  }

  /**
   * Starts dragging the scrollbar thumb and stores the initial pointer state.
   * @param {PointerEvent} event - Pointer event that starts the drag.
   * @returns {void} No value.
   */
  startDragging(event: PointerEvent): void {
    if (!this.surveyList) return;

    this.isDragging = true;
    this.startY = event.clientY;
    this.startScrollTop = this.surveyList.nativeElement.scrollTop;

    event.preventDefault();
  }

  /**
   * Starts dragging the horizontal ending-soon indicator.
   * @param {PointerEvent} event - Pointer event that starts the drag.
   * @returns {void} No value.
   */
  startEndingSoonDragging(event: PointerEvent): void {
    if (!this.endingSoonList) return;
    this.isEndingSoonDragging = true;
    this.endingSoonStartX = event.clientX;
    this.endingSoonStartScrollLeft = this.endingSoonList.nativeElement.scrollLeft;
    event.preventDefault();
  }

  /**
   * Scrolls the survey lists as the pointer moves.
   * @param {PointerEvent} event - Pointer movement event.
   * @returns {void} No value.
   */
  @HostListener('document:pointermove', ['$event'])
  onDrag(event: PointerEvent): void {
    if (this.isDragging) this.dragAllSurveysThumb(event);
    if (this.isEndingSoonDragging) this.dragEndingSoonThumb(event);
  }

  /**
   * Drags the vertical all-surveys thumb.
   * @param {PointerEvent} event - Current pointer movement event.
   * @returns {void} No value.
   */
  private dragAllSurveysThumb(event: PointerEvent): void {
    const elements = this.getScrollElements();
    if (elements) this.updateScrollFromDrag(event, elements);
  }

  /**
   * Drags the horizontal ending-soon thumb.
   * @param {PointerEvent} event - Current pointer movement event.
   * @returns {void} No value.
   */
  private dragEndingSoonThumb(event: PointerEvent): void {
    const elements = this.getEndingSoonScrollElements();
    if (elements) this.updateEndingSoonScrollFromDrag(event, elements);
  }

  /**
   * Returns the scrollbar elements when all view references are available.
   * @returns {ScrollElements | null} Scroll elements, or null if a view reference is missing.
   */
  private getScrollElements(): ScrollElements | null {
    if (!this.surveyList || !this.scrollTrack || !this.scrollThumb) return null;
    return {
      list: this.surveyList.nativeElement,
      track: this.scrollTrack.nativeElement,
      thumb: this.scrollThumb.nativeElement,
    };
  }

  /**
   * Converts the pointer movement into a new vertical list scroll position.
   * @param {PointerEvent} event - Current pointer movement event.
   * @param {ScrollElements} elements - List, track, and thumb elements.
   * @returns {void} No value.
   */
  private updateScrollFromDrag(
    event: PointerEvent,
    { list, track, thumb }: ScrollElements
  ): void {
    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    if (maxThumbTop <= MIN_SCROLL_VALUE || maxScroll <= MIN_SCROLL_VALUE) return;
    const delta = event.clientY - this.startY;
    list.scrollTop = this.startScrollTop + (delta / maxThumbTop) * maxScroll;
  }

  /**
   * Converts pointer movement into horizontal list scrolling.
   * @param {PointerEvent} event - Current pointer movement event.
   * @param {EndingSoonScrollElements} elements - List, track, and thumb elements.
   * @returns {void} No value.
   */
  private updateEndingSoonScrollFromDrag(
    event: PointerEvent,
    { list, track, thumb }: EndingSoonScrollElements
  ): void {
    const maxScroll = list.scrollWidth - list.clientWidth;
    const maxThumbLeft = track.clientWidth - thumb.offsetWidth;
    if (maxThumbLeft <= MIN_SCROLL_VALUE || maxScroll <= MIN_SCROLL_VALUE) return;
    const delta = event.clientX - this.endingSoonStartX;
    list.scrollLeft = this.endingSoonStartScrollLeft + (delta / maxThumbLeft) * maxScroll;
  }

  /**
   * Clears the active dragging state for both survey lists.
   * @returns {void} No value.
   */
  @HostListener('document:pointerup')
  stopDragging(): void {
    this.isDragging = false;
    this.isEndingSoonDragging = false;
  }

  /**
   * Opens the new-survey dialog and locks body scrolling.
   * @returns {void} No value.
   */
  openSurveyOverlay(): void {
    document.body.style.overflow = 'hidden';
    this.showSurveyOverlay = true;
  }

  /**
   * Closes the new-survey dialog and restores body scrolling.
   * @returns {void} No value.
   */
  closeSurveyOverlay(): void {
    this.showSurveyOverlay = false;
    document.body.style.removeProperty('overflow');
  }

  /**
   * Removes the body scroll lock when the dashboard is destroyed.
   * @returns {void} No value.
   */
  ngOnDestroy(): void {
    document.body.style.removeProperty('overflow');
  }

  /**
   * Schedules scrollbar measurement after Angular renders the updated view.
   * @returns {void} No value.
   */
  private updateScrollbarAfterRender(): void {
    afterNextRender(
      () => {
        this.updateScrollbar();
        this.updateEndingSoonScrollbar();
      },
      { injector: this.injector }
    );
  }

  /**
   * Reloads surveys after publishing and refreshes the scrollbar afterward.
   * @returns {Promise<void>} A promise that resolves after the surveys are reloaded.
   */
  async onSurveySaved(): Promise<void> {
    await this.supabase.getSurveys();
    this.updateScrollbarAfterRender();
  }

  /**
   * Returns the display label for a survey's remaining time.
   * @param {string} endDate - Survey end date to format.
   * @returns {string} Label describing when the survey ends or that it has ended.
   */
  getEndDateLabel(endDate: string): string {
    const days = this.getDaysUntil(endDate);

    if (days === CURRENT_OR_FUTURE_DAY) return 'Ends today';
    if (days === ONE_DAY) return `Ends in ${ONE_DAY} Day`;
    if (days > ONE_DAY) return `Ends in ${days} Days`;

    return 'Survey ended';
  }

  /**
   * Returns the display label matching a stored category value.
   * @param {string | null} category - Stored category slug, or null.
   * @returns {string} Display label, the original value if unknown, or an empty string.
   */
  formatCategory(category: string | null): string {
    if (!category) return '';
    return Object.entries(this.categoryValues)
      .find(([, value]) => value === category)?.[0] ?? category;
  }

  /**
   * Closes the survey overlay when the Escape key is pressed.
   * @returns {void} No value.
   */
  @HostListener('document:keydown.escape')
  closeOverlayOnEscape(): void {
    if (this.showSurveyOverlay) {
      this.closeSurveyOverlay();
    }
  }
}
