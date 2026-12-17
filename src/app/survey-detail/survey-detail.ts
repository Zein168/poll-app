import {
  Component,
  ElementRef,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
  WritableSignal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { type RealtimeChannel } from '@supabase/supabase-js';

import { NewSurvey } from '../new-survey/new-survey';
import { Supabase } from '../services/supabase';
import {
  createResponseData,
  formatSurveyCategory,
  formatSurveyDate,
  hasPastEndDate,
  isSelectedAnswers,
  type SelectedAnswers,
  type SurveyRecord,
  updateSelectedAnswers,
} from './utils/survey-detail.utils';

const ACTIVE_SURVEY_STATUS = 'active';
const LOADING_RESET_DELAY_MS = 0;
const NO_VOTES = 0;
const PERCENTAGE_TOTAL = 100;
const MINIMUM_VALID_SURVEY_ID = 1;
const MINIMUM_SELECTED_ANSWERS = 1;
const SUBMITTED_SURVEY_STORAGE_PREFIX = 'poll-app:submitted-survey:';
const MIN_SCROLL_VALUE = 0;
const COMPLETED_OVERLAY_DURATION_MS = 4 * 1000;

@Component({
  selector: 'app-survey-detail',
  imports: [NewSurvey, RouterLink],
  templateUrl: './survey-detail.html',
  styleUrl: './survey-detail.scss',
})

export class SurveyDetail implements OnInit, OnDestroy {
  readonly supabase: Supabase = inject(Supabase);
  readonly route: ActivatedRoute = inject(ActivatedRoute);
  survey: WritableSignal<SurveyRecord | null> = signal<SurveyRecord | null>(null);
  isLoading: WritableSignal<boolean> = signal<boolean>(true);
  showResults: WritableSignal<boolean> = signal<boolean>(false);
  selectedAnswers: WritableSignal<SelectedAnswers> = signal<SelectedAnswers>({});
  hasSubmittedResponse: boolean = false;
  showCompletedOverlay: WritableSignal<boolean> = signal<boolean>(false);
  showIncompleteAnswersOverlay: boolean = false;
  showSurveyOverlay: boolean = false;
  private responseChannel: RealtimeChannel | null = null;
  private completedOverlayTimer: ReturnType<typeof setTimeout> | null = null;
  @ViewChild('questionsList') questionsList?: ElementRef<HTMLDivElement>;
  @ViewChild('questionsTrack') questionsTrack?: ElementRef<HTMLDivElement>;
  @ViewChild('questionsThumb') questionsThumb?: ElementRef<HTMLDivElement>;
  @ViewChild('resultsList') resultsList?: ElementRef<HTMLDivElement>;
  @ViewChild('resultsTrack') resultsTrack?: ElementRef<HTMLDivElement>;
  @ViewChild('resultsThumb') resultsThumb?: ElementRef<HTMLDivElement>;
  private isQuestionsDragging: boolean = false;
  private questionsDragStartY: number = MIN_SCROLL_VALUE;
  private questionsDragStartScrollTop: number = MIN_SCROLL_VALUE;
  private isResultsDragging: boolean = false;
  private resultsDragStartY: number = MIN_SCROLL_VALUE;
  private resultsDragStartScrollTop: number = MIN_SCROLL_VALUE;

  /**
   * Reports whether the survey is inactive or its end date has passed.
   * @returns {boolean} Whether the current survey is closed.
   */
  get isSurveyClosed(): boolean {
    const currentSurvey = this.survey();
    if (!currentSurvey) return false;
    return currentSurvey.status !== ACTIVE_SURVEY_STATUS ||
      hasPastEndDate(currentSurvey.end_date);
  }

  /** Loads survey data when the route contains a valid survey ID. */
  async ngOnInit(): Promise<void> {
    const surveyId = this.getSurveyId();
    if (surveyId === null) {
      this.isLoading.set(false);
      return;
    }
    try {
      await this.loadSurveyData(surveyId);
      this.restoreSubmittedResponse(surveyId);
    } finally {
      this.scheduleLoadingReset();
    }
  }

  /** Returns a positive integer survey ID from the current route. */
  private getSurveyId(): number | null {
    const surveyId = Number(this.route.snapshot.paramMap.get('id'));
    return Number.isInteger(surveyId) && surveyId >= MINIMUM_VALID_SURVEY_ID
      ? surveyId
      : null;
  }

  /** Restores this browser's saved answer selection for the survey. */
  private restoreSubmittedResponse(surveyId: number): void {
    const savedAnswers = this.readSubmittedAnswers(surveyId);
    if (!savedAnswers) return;
    this.selectedAnswers.set(savedAnswers);
    this.hasSubmittedResponse = true;
    this.showResults.set(true);
  }

  /** Reads a valid submitted answer map from local storage. */
  private readSubmittedAnswers(surveyId: number): SelectedAnswers | null {
    if (typeof window === 'undefined') return null;
    try {
      const saved = window.localStorage.getItem(this.getStorageKey(surveyId));
      const parsed: unknown = saved ? JSON.parse(saved) : null;
      return isSelectedAnswers(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  /** Builds the per-survey local-storage key. */
  private getStorageKey(surveyId: number): string {
    return `${SUBMITTED_SURVEY_STORAGE_PREFIX}${surveyId}`;
  }

  /** Saves the submitted answer selection in this browser. */
  private storeSubmittedAnswers(): void {
    const surveyId = this.survey()?.id;
    if (surveyId === undefined || typeof window === 'undefined') return;
    try {
      const storageKey = this.getStorageKey(surveyId);
      const answerMap = JSON.stringify(this.selectedAnswers());
      window.localStorage.setItem(storageKey, answerMap);
    } catch {
    }
  }

  /** Clears the loading state after the current view update. */
  private scheduleLoadingReset(): void {
    setTimeout(() => {
      this.isLoading.set(false);
      requestAnimationFrame(() => {
        this.updateQuestionsScrollbar();
        this.updateResultsScrollbar();
      });
    }, LOADING_RESET_DELAY_MS);
  }

  /** Recalculates the custom question-list scrollbar from its scroll dimensions. */
  updateQuestionsScrollbar(): void {
    const list = this.questionsList?.nativeElement;
    const track = this.questionsTrack?.nativeElement;
    const thumb = this.questionsThumb?.nativeElement;
    if (!list || !track || !thumb) return;

    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    thumb.style.top = maxScroll > MIN_SCROLL_VALUE && maxThumbTop > MIN_SCROLL_VALUE
      ? `${(list.scrollTop / maxScroll) * maxThumbTop}px`
      : '0px';
    track.style.visibility = maxScroll > MIN_SCROLL_VALUE ? 'visible' : 'hidden';
  }

  /** Recalculates the question scrollbar after the viewport changes size. */
  @HostListener('window:resize')
  onQuestionsViewportResize(): void {
    this.updateQuestionsScrollbar();
    this.updateResultsScrollbar();
  }

  /** Starts dragging the survey-question scrollbar thumb. */
  startQuestionsDragging(event: PointerEvent): void {
    if (!this.questionsList) return;
    this.isQuestionsDragging = true;
    this.questionsDragStartY = event.clientY;
    this.questionsDragStartScrollTop = this.questionsList.nativeElement.scrollTop;
    event.preventDefault();
  }

  /** Moves the question list while its scrollbar thumb is being dragged. */
  @HostListener('document:pointermove', ['$event'])
  onQuestionsThumbDrag(event: PointerEvent): void {
    if (!this.isQuestionsDragging) return;
    const list = this.questionsList?.nativeElement;
    const track = this.questionsTrack?.nativeElement;
    const thumb = this.questionsThumb?.nativeElement;
    if (!list || !track || !thumb) return;
    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    if (maxScroll <= MIN_SCROLL_VALUE || maxThumbTop <= MIN_SCROLL_VALUE) return;
    list.scrollTop = this.questionsDragStartScrollTop +
      ((event.clientY - this.questionsDragStartY) / maxThumbTop) * maxScroll;
  }

  /** Stops dragging the question scrollbar after pointer release or cancellation. */
  @HostListener('document:pointerup')
  @HostListener('document:pointercancel')
  stopQuestionsDragging(): void {
    this.isQuestionsDragging = false;
    this.isResultsDragging = false;
  }

  /** Recalculates the custom results scrollbar from its scroll dimensions. */
  updateResultsScrollbar(): void {
    const list = this.resultsList?.nativeElement;
    const track = this.resultsTrack?.nativeElement;
    const thumb = this.resultsThumb?.nativeElement;
    if (!list || !track || !thumb) return;

    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    thumb.style.top = maxScroll > MIN_SCROLL_VALUE && maxThumbTop > MIN_SCROLL_VALUE
      ? `${(list.scrollTop / maxScroll) * maxThumbTop}px`
      : '0px';
    const isCollapsedOnCompactLayout = window.innerWidth <= 1200 && !this.showResults();
    track.style.visibility = maxScroll > MIN_SCROLL_VALUE && !isCollapsedOnCompactLayout
      ? 'visible'
      : 'hidden';
  }

  /** Starts dragging the survey-results scrollbar thumb. */
  startResultsDragging(event: PointerEvent): void {
    if (!this.resultsList) return;
    this.isResultsDragging = true;
    this.resultsDragStartY = event.clientY;
    this.resultsDragStartScrollTop = this.resultsList.nativeElement.scrollTop;
    event.preventDefault();
  }

  /** Moves the results area while its scrollbar thumb is being dragged. */
  @HostListener('document:pointermove', ['$event'])
  onResultsThumbDrag(event: PointerEvent): void {
    if (!this.isResultsDragging) return;
    const list = this.resultsList?.nativeElement;
    const track = this.resultsTrack?.nativeElement;
    const thumb = this.resultsThumb?.nativeElement;
    if (!list || !track || !thumb) return;
    const maxScroll = list.scrollHeight - list.clientHeight;
    const maxThumbTop = track.clientHeight - thumb.offsetHeight;
    if (maxScroll <= MIN_SCROLL_VALUE || maxThumbTop <= MIN_SCROLL_VALUE) return;
    list.scrollTop = this.resultsDragStartScrollTop +
      ((event.clientY - this.resultsDragStartY) / maxThumbTop) * maxScroll;
  }

  /** Loads questions, answers, statistics, and the survey record. */
  async loadSurveyData(id: number): Promise<void> {
    await this.supabase.getQuestions(id);
    await this.supabase.getAnswersForSurvey(id);
    await this.supabase.getSurveyStatistics();
    this.subscribeToLiveResults(id);
    const survey = await this.fetchSurvey(id);
    if (survey) this.survey.set(survey);
  }

  /** Subscribes to response changes and reloads the current survey statistics. */
  private subscribeToLiveResults(surveyId: number): void {
    const questionIds = this.supabase.questions().map(question => question.id);
    this.responseChannel = this.supabase.listenToSurveyResponses(
      surveyId,
      questionIds,
      () => {
        void this.supabase.getSurveyStatistics().then(() => {
          requestAnimationFrame(() => this.updateResultsScrollbar());
        });
      }
    );
  }

  /** Removes the realtime subscription when the detail view is closed. */
  ngOnDestroy(): void {
    this.clearCompletedOverlayTimer();
    if (this.responseChannel) {
      void this.supabase.supabase.removeChannel(this.responseChannel);
    }
  }

  /** Fetches one survey record by ID, returning null when it cannot be loaded. */
  private async fetchSurvey(id: number): Promise<SurveyRecord | null> {
    const { data, error } = await this.supabase.supabase
      .from('surveys')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('error', error);
      return null;
    }
    return data;
  }

  /** Updates selected answers for a question according to its selection mode. */
  updateSelectedAnswer(
    questionId: number,
    answerId: number,
    event: Event,
    allowMultiple: boolean
  ): void {
    if (this.hasSubmittedResponse || !(event.target instanceof HTMLInputElement)) return;
    const checked = event.target.checked;
    this.selectedAnswers.update(selected => updateSelectedAnswers(
      selected,
      questionId,
      answerId,
      checked,
      allowMultiple
    ));
    this.showResults.set(true);
  }

  /** Saves valid responses while keeping the submitted selections visible. */
  async completeSurvey(): Promise<void> {
    if (this.hasSubmittedResponse || !this.canSubmitResponses() || !await this.insertResponses()) return;
    this.hasSubmittedResponse = true;
    this.storeSubmittedAnswers();
    this.showCompletedOverlay.set(true);
    this.completedOverlayTimer = setTimeout(() => {
      this.completedOverlayTimer = null;
      this.closeCompletedOverlay();
    }, COMPLETED_OVERLAY_DURATION_MS);
    await this.supabase.getSurveyStatistics();
    requestAnimationFrame(() => this.updateResultsScrollbar());
  }

  /** Closes the completion confirmation from its close button or backdrop. */
  closeCompletedOverlay(): void {
    this.clearCompletedOverlayTimer();
    this.showCompletedOverlay.set(false);
    this.showIncompleteAnswersOverlay = false;
  }

  /** Cancels the automatic dismissal timer for the completion overlay. */
  private clearCompletedOverlayTimer(): void {
    if (this.completedOverlayTimer === null) return;
    clearTimeout(this.completedOverlayTimer);
    this.completedOverlayTimer = null;
  }

  /** Closes the completion confirmation with Escape. */
  @HostListener('document:keydown.escape')
  closeCompletedOverlayOnEscape(): void {
    this.closeCompletedOverlay();
  }

  /** Checks that the survey is open and every question has an answer. */
  private canSubmitResponses(): boolean {
    if (this.isSurveyClosed) {
      alert('This survey has already ended.');
      return false;
    }
    const allQuestionsAnswered = this.areAllQuestionsAnswered();
    if (!allQuestionsAnswered) this.showIncompleteAnswersOverlay = true;
    return allQuestionsAnswered;
  }

  /** Inserts the selected responses and reports whether the insert succeeded. */
  private async insertResponses(): Promise<boolean> {
    const responseData = createResponseData(
      this.supabase.questions(),
      this.selectedAnswers()
    );
    const { error } = await this.supabase.supabase
      .from('responses')
      .insert(responseData);
    return error ? this.handleResponseError(error) : true;
  }

  /** Logs a response insert failure and informs the user. */
  private handleResponseError(error: unknown): false {
    console.error('Response error:', error);
    alert('Error submitting your answers.');
    return false;
  }

  /** Formats a stored date as DD.MM.YYYY, or returns an empty string. */
  formatDate(date: string | null): string {
    return formatSurveyDate(date);
  }

  /** Converts a category slug into a display label. */
  formatCategory(category: string | null): string {
    return formatSurveyCategory(category);
  }

  /** Reports whether the survey has saved votes or pending answer selections. */
  hasVotes(): boolean {
    const hasSavedVotes = this.supabase.statistics().some(item => item.votes > NO_VOTES);
    const hasPendingAnswers = Object.values(this.selectedAnswers()).some(
      answers => (answers?.length ?? NO_VOTES) > NO_VOTES
    );
    return hasSavedVotes || hasPendingAnswers;
  }

  /** Returns result percentages including the current unsaved selections. */
  getAnswerPercentage(questionId: number, answerId: number): number {
    const pendingAnswers = this.hasSubmittedResponse
      ? []
      : this.selectedAnswers()[questionId] ?? [];
    const savedAnswerVotes = this.supabase.statistics().find(
      item => item.question_id === questionId && item.answer_id === answerId
    )?.votes ?? NO_VOTES;
    const totalVotes = this.supabase.getTotalVotes(questionId) + pendingAnswers.length;

    if (totalVotes === NO_VOTES) return NO_VOTES;

    const previewVote = Number(pendingAnswers.includes(answerId));
    return Math.round(((savedAnswerVotes + previewVote) / totalVotes) * PERCENTAGE_TOTAL);
  }

  /** Opens or closes the survey results section. */
  toggleResults(): void {
    this.showResults.update(isOpen => !isOpen);
    requestAnimationFrame(() => this.updateResultsScrollbar());
  }

  /** Opens the create-survey overlay. */
  openSurveyOverlay(): void {
    this.showSurveyOverlay = true;
  }

  /** Closes the create-survey overlay. */
  closeSurveyOverlay(): void {
    this.showSurveyOverlay = false;
  }

  /** Checks that every survey question has at least one selected answer. */
  areAllQuestionsAnswered(): boolean {
    const questions = this.supabase.questions();
    const selected = this.selectedAnswers();

    return questions.every(
      question =>
        (selected[question.id]?.length ?? NO_VOTES) >= MINIMUM_SELECTED_ANSWERS
    );
  }
}
