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

type DashboardSurvey = ReturnType<Supabase['surveys']>[number];

type ScrollbarMetrics = {
  thumbTop: number;
  hasOverflow: boolean;
};

const MOBILE_SCROLLBAR_BREAKPOINT = 680;
const DESKTOP_SCROLLBAR_OFFSET = 60;
const MIN_SCROLL_VALUE = 0;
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

  /** Loads surveys, then schedules the first scrollbar measurement. */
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

  /** Returns the number of days between today and the survey end date. */
  getDaysUntil(endDate: string): number {
    const today = new Date();
    const end = new Date(endDate);

    today.setHours(MIDNIGHT, MIDNIGHT, MIDNIGHT, MIDNIGHT);
    end.setHours(MIDNIGHT, MIDNIGHT, MIDNIGHT, MIDNIGHT);

    return Math.ceil(
      (end.getTime() - today.getTime()) / MILLISECONDS_PER_DAY
    );
  }

  activeTab: 'active' | 'past' = 'active';

  /** Returns surveys matching the selected status tab and category. */
  get filteredSurveys(): DashboardSurvey[] {
    return this.supabase.surveys().filter(
      survey =>
        this.isSurveyInSelectedTab(survey.end_date) &&
        this.matchesSelectedCategory(survey.categories)
    );
  }

  /** Maps mouse-wheel movement to horizontal scrolling in the card row. */
  scrollSurveyCards(event: WheelEvent): void {
    const list = event.currentTarget as HTMLElement;
    const delta = this.getWheelDelta(event);
    const target = this.getSurveyCardScrollTarget(list, delta);
    if (target === null) return;
    event.preventDefault();
    list.scrollTo({ left: target, behavior: 'smooth' });
  }

  /** Chooses the dominant horizontal or vertical wheel movement. */
  private getWheelDelta(event: WheelEvent): number {
    return Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ? event.deltaX
      : event.deltaY;
  }

  /** Calculates the next horizontal position for the ending-soon cards. */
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

  /** Checks whether a survey belongs in the currently selected status tab. */
  private isSurveyInSelectedTab(endDate: string | null): boolean {
    if (!endDate) return this.activeTab === 'active';
    const days = this.getDaysUntil(endDate);
    return this.activeTab === 'active'
      ? days >= CURRENT_OR_FUTURE_DAY
      : days < CURRENT_OR_FUTURE_DAY;
  }

  /** Checks whether a survey matches the selected category. */
  private matchesSelectedCategory(category: string | null): boolean {
    if (!this.selectedCategory || this.selectedCategory === 'All Surveys') return true;
    return category === this.categoryValues[this.selectedCategory];
  }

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

  /** Opens or closes the category dropdown. */
  toggleCategoryDropdown(): void {
    this.categoryDropdownOpen = !this.categoryDropdownOpen;
  }

  /** Selects a category and closes the dropdown. */
  selectCategory(category: string): void {
    this.selectedCategory = category;
    this.categoryDropdownOpen = false;
    this.updateScrollbarAfterRender();
  }

  /** Changes the active survey tab and refreshes the list scrollbar. */
  setActiveTab(tab: 'active' | 'past'): void {
    this.activeTab = tab;
    this.updateScrollbarAfterRender();
  }

  categoryDropdownHovered: boolean = false;

  /** Returns surveys whose end dates fall within the next seven days. */
  get endingSoonSurveys(): DashboardSurvey[] {
    return this.supabase.surveys()
      .filter(survey => this.isEndingSoonSurvey(survey))
      .sort((first, second) => first.end_date.localeCompare(second.end_date));
  }

  /** Checks whether a survey has an end date within the next seven days. */
  private isEndingSoonSurvey(
    survey: DashboardSurvey
  ): survey is DashboardSurvey & { end_date: string } {
    if (!survey.end_date) return false;
    const days = this.getDaysUntil(survey.end_date);
    return days >= CURRENT_OR_FUTURE_DAY && days <= ENDING_SOON_DAYS;
  }

  @ViewChild('surveyList') surveyList?: ElementRef<HTMLDivElement>;
  @ViewChild('scrollTrack') scrollTrack?: ElementRef<HTMLDivElement>;
  @ViewChild('scrollThumb') scrollThumb?: ElementRef<HTMLDivElement>;

  isDragging: boolean = false;
  startY: number = MIN_SCROLL_VALUE;
  startScrollTop: number = MIN_SCROLL_VALUE;

  /** Updates scrollbar position and visibility from the list dimensions. */
  updateScrollbar(): void {
    const elements = this.getScrollElements();
    if (!elements) return;
    const metrics = this.getScrollbarMetrics(elements);
    this.applyScrollbarMetrics(elements, metrics);
  }

  /** Calculates the thumb position and overflow state from the list dimensions. */
  private getScrollbarMetrics({ list, track, thumb }: ScrollElements): ScrollbarMetrics {
    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    const topOffset = this.getScrollbarTopOffset();
    const thumbTop = maxScroll > MIN_SCROLL_VALUE
      ? (list.scrollTop / maxScroll) * maxThumbTop + topOffset
      : topOffset;
    return { thumbTop, hasOverflow: maxScroll > MIN_SCROLL_VALUE };
  }

  /** Returns the top offset used by the custom scrollbar at this viewport width. */
  private getScrollbarTopOffset(): number {
    return window.innerWidth <= MOBILE_SCROLLBAR_BREAKPOINT
      ? MIN_SCROLL_VALUE
      : DESKTOP_SCROLLBAR_OFFSET;
  }

  /** Applies calculated scrollbar metrics to the custom scrollbar elements. */
  private applyScrollbarMetrics(elements: ScrollElements, metrics: ScrollbarMetrics): void {
    elements.thumb.style.top = `${metrics.thumbTop}px`;
    elements.track.style.visibility = metrics.hasOverflow ? 'visible' : 'hidden';
  }

  /** Recalculates the scrollbar thumb after the viewport is resized. */
  @HostListener('window:resize')
  onWindowResize(): void {
    this.updateScrollbar();
  }

  /** Starts dragging the scrollbar thumb and stores the initial pointer state. */
  startDragging(event: PointerEvent): void {
    if (!this.surveyList) return;

    this.isDragging = true;
    this.startY = event.clientY;
    this.startScrollTop = this.surveyList.nativeElement.scrollTop;

    event.preventDefault();
  }

  /** Scrolls the survey list as the pointer moves. */
  @HostListener('document:pointermove', ['$event'])
  onDrag(event: PointerEvent): void {
    if (!this.isDragging) return;
    const elements = this.getScrollElements();
    if (!elements) return;
    this.updateScrollFromDrag(event, elements);
  }

  /** Returns the scrollbar elements when all view references are available. */
  private getScrollElements(): ScrollElements | null {
    if (!this.surveyList || !this.scrollTrack || !this.scrollThumb) return null;
    return {
      list: this.surveyList.nativeElement,
      track: this.scrollTrack.nativeElement,
      thumb: this.scrollThumb.nativeElement,
    };
  }

  /** Converts the pointer movement into a new list scroll position. */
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

  /** Clears the active dragging state. */
  @HostListener('document:pointerup')
  stopDragging(): void {
    this.isDragging = false;
  }

  showSurveyOverlay: boolean = false;

  /** Opens the new-survey dialog. */
  openSurveyOverlay(): void {
    document.body.style.overflow = 'hidden';
    this.showSurveyOverlay = true;
  }

  /** Closes the new-survey dialog. */
  closeSurveyOverlay(): void {
    this.showSurveyOverlay = false;
    document.body.style.removeProperty('overflow');
  }

  /** Removes the body scroll lock if the dashboard is destroyed with the dialog open. */
  ngOnDestroy(): void {
    document.body.style.removeProperty('overflow');
  }

  /** Schedules scrollbar measurement after Angular renders the updated view. */
  private updateScrollbarAfterRender(): void {
    afterNextRender(
      () => this.updateScrollbar(),
      { injector: this.injector }
    );
  }

  /** Reloads surveys after publishing and refreshes the scrollbar afterward. */
  async onSurveySaved(): Promise<void> {
    await this.supabase.getSurveys();
    this.updateScrollbarAfterRender();
  }

  /** Returns the display label for a survey's remaining time. */
  getEndDateLabel(endDate: string): string {
    const days = this.getDaysUntil(endDate);

    if (days === CURRENT_OR_FUTURE_DAY) return 'Ends today';
    if (days === ONE_DAY) return `Ends in ${ONE_DAY} Day`;
    if (days > ONE_DAY) return `Ends in ${days} Days`;

    return 'Survey ended';
  }

  /** Returns the display label matching a stored category value. */
  formatCategory(category: string | null): string {
    if (!category) return '';
    return Object.entries(this.categoryValues)
      .find(([, value]) => value === category)?.[0] ?? category;
  }

  /** Closes the survey overlay when the Escape key is pressed. */
  @HostListener('document:keydown.escape')
  closeOverlayOnEscape(): void {
    if (this.showSurveyOverlay) {
      this.closeSurveyOverlay();
    }
  }
}
