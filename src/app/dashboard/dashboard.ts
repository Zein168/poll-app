import {
  Component, OnInit, inject,
  ViewChild,
  ElementRef,
  HostListener,
  Injector,
  afterNextRender
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Supabase } from '../services/supabase';
import { NewSurvey } from '../new-survey/new-survey';

type ScrollElements = {
  list: HTMLDivElement;
  track: HTMLDivElement;
  thumb: HTMLDivElement;
};

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, NewSurvey],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',

})

export class Dashboard implements OnInit {
  private readonly supabase = inject(Supabase);
  private readonly injector = inject(Injector);

  async ngOnInit(): Promise<void> {
    await this.supabase.getSurveys();
    this.updateScrollbarAfterRender();
  }

  getDaysUntil(endDate: string): number {
    const today = new Date();
    const end = new Date(endDate);

    today.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    return Math.ceil(
      (end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
  }

  activeTab: 'active' | 'past' = 'active';

  get filteredSurveys() {
    return this.supabase.surveys().filter(
      survey =>
        this.isSurveyInSelectedTab(survey.end_date) &&
        this.matchesSelectedCategory(survey.categories)
    );
  }

  private isSurveyInSelectedTab(endDate: string | null): boolean {
    if (!endDate) return this.activeTab === 'active';
    const days = this.getDaysUntil(endDate);
    return this.activeTab === 'active' ? days >= 0 : days < 0;
  }

  private matchesSelectedCategory(category: string | null): boolean {
    return !this.selectedCategory ||
      this.selectedCategory === 'All Surveys' ||
      category === this.selectedCategory;
  }

  categoryDropdownOpen = false;

  selectedCategory = '';

  readonly categories = [
    'All Surveys',
    'Team Activities',
    'Health & Wellness',
    'Gaming & Entertainment',
    'Education & Learning',
    'Lifestyle & Preferences',
    'Technology & Innovation',
  ];

  toggleCategoryDropdown() {
    this.categoryDropdownOpen = !this.categoryDropdownOpen;
  }

  selectCategory(category: string) {
    this.selectedCategory = category;
    this.categoryDropdownOpen = false;
  }

  categoryDropdownHovered = false;

  get endingSoonSurveys() {
    return this.supabase.surveys().filter((survey) => {
      if (!survey.end_date) return false;

      const days = this.getDaysUntil(survey.end_date);

      return days >= 0 && days <= 7;
    });
  }

  @ViewChild('surveyList') surveyList?: ElementRef<HTMLDivElement>;
  @ViewChild('scrollTrack') scrollTrack?: ElementRef<HTMLDivElement>;
  @ViewChild('scrollThumb') scrollThumb?: ElementRef<HTMLDivElement>;


  isDragging = false;
  startY = 0;
  startScrollTop = 0;



  updateScrollbar() {
    if (!this.surveyList || !this.scrollTrack || !this.scrollThumb) return;
    const list = this.surveyList.nativeElement;
    const track = this.scrollTrack.nativeElement;
    const maxScroll = list.scrollHeight - list.clientHeight;
    const thumbHeight = this.scrollThumb.nativeElement.offsetHeight;
    const maxThumbTop = track.clientHeight - thumbHeight;

    const thumbTop = maxScroll > 0
      ? (list.scrollTop / maxScroll) * maxThumbTop + 60
      : 60;
    this.scrollThumb.nativeElement.style.top = `${thumbTop}px`;
    track.style.visibility = maxScroll > 0 ? 'visible' : 'hidden';
  }

  startDragging(event: PointerEvent) {
    if (!this.surveyList) return;

    this.isDragging = true;
    this.startY = event.clientY;
    this.startScrollTop = this.surveyList.nativeElement.scrollTop;

    event.preventDefault();
  }

  @HostListener('document:pointermove', ['$event'])
  onDrag(event: PointerEvent): void {
    if (!this.isDragging) return;
    const elements = this.getScrollElements();
    if (!elements) return;
    this.updateScrollFromDrag(event, elements);
  }

  private getScrollElements(): ScrollElements | null {
    if (!this.surveyList || !this.scrollTrack || !this.scrollThumb) return null;
    return {
      list: this.surveyList.nativeElement,
      track: this.scrollTrack.nativeElement,
      thumb: this.scrollThumb.nativeElement,
    };
  }

  private updateScrollFromDrag(
    event: PointerEvent,
    { list, track, thumb }: ScrollElements
  ): void {
    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    if (maxThumbTop <= 0 || maxScroll <= 0) return;
    const delta = event.clientY - this.startY;
    list.scrollTop = this.startScrollTop + (delta / maxThumbTop) * maxScroll;
  }

  @HostListener('document:pointerup')
  stopDragging() {
    this.isDragging = false;
  }

  showSurveyOverlay = false;

  openSurveyOverlay() {
    this.showSurveyOverlay = true;
  }

  closeSurveyOverlay() {
    this.showSurveyOverlay = false;
  }

  private updateScrollbarAfterRender(): void {
    afterNextRender(
      () => this.updateScrollbar(),
      { injector: this.injector }
    );
  }

  async onSurveySaved() {
    await this.supabase.getSurveys();
    this.updateScrollbarAfterRender();
  }

  getEndDateLabel(endDate: string): string {
    const days = this.getDaysUntil(endDate);

    if (days === 0) return 'Ends today';
    if (days === 1) return 'Ends in 1 Day';
    if (days > 1) return `Ends in ${days} Days`;

    return 'Survey ended';
  }
}
