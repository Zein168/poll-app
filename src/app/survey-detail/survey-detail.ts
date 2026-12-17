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
import { canSubmitResponses, insertResponses } from './logic/survey-response';
import { SurveyDetailScrollState } from './state/survey-detail-scroll-state';
import {
  fetchSurvey,
  getSurveyId,
  readSubmittedAnswers,
  subscribeToLiveResults,
  storeSubmittedAnswers,
} from './state/survey-detail-session';
import {
  areSurveyQuestionsAnswered,
  getSurveyAnswerPercentage,
  hasSurveyVotes,
} from './utils/survey-results.utils';
import {
  formatSurveyCategory,
  formatSurveyDate,
  isSurveyClosed,
  type SelectedAnswers,
  type SurveyRecord,
  updateSelectedAnswers,
} from './utils/survey-detail.utils';

const LOADING_RESET_DELAY_MS = 0;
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
  private readonly scrollState: SurveyDetailScrollState = new SurveyDetailScrollState();
  @ViewChild('questionsList') questionsList?: ElementRef<HTMLDivElement>;
  @ViewChild('questionsTrack') questionsTrack?: ElementRef<HTMLDivElement>;
  @ViewChild('questionsThumb') questionsThumb?: ElementRef<HTMLDivElement>;
  @ViewChild('resultsList') resultsList?: ElementRef<HTMLDivElement>;
  @ViewChild('resultsTrack') resultsTrack?: ElementRef<HTMLDivElement>;
  @ViewChild('resultsThumb') resultsThumb?: ElementRef<HTMLDivElement>;
  /**
   * Reports whether the survey is inactive or its end date has passed.
   * @returns {boolean} Whether the current survey is closed.
   */
  get isSurveyClosed(): boolean {
    return isSurveyClosed(this.survey());
  }

  /**
   * Loads survey data when the route contains a valid survey ID.
   * @returns {Promise<void>} Promise that resolves after the survey data load is scheduled to finish.
   */
  async ngOnInit(): Promise<void> {
    const surveyId = getSurveyId(this.route);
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

  /**
   * Restores saved answers and submitted state for the current survey.
   * @param {number} surveyId - ID of the survey whose answers should be restored.
   * @returns {void} No value.
   */
  private restoreSubmittedResponse(surveyId: number): void {
    const savedAnswers = readSubmittedAnswers(surveyId);
    if (!savedAnswers) return;
    this.selectedAnswers.set(savedAnswers);
    this.hasSubmittedResponse = true;
    this.showResults.set(true);
  }

  /**
   * Clears the loading state after the current view update.
   * @returns {void} No value.
   */
  private scheduleLoadingReset(): void {
    setTimeout(() => {
      this.isLoading.set(false);
      requestAnimationFrame(() => {
        this.updateQuestionsScrollbar();
        this.updateResultsScrollbar();
      });
    }, LOADING_RESET_DELAY_MS);
  }

  /**
   * Recalculates the custom question-list scrollbar from its scroll dimensions.
   * @returns {void} No value.
   */
  updateQuestionsScrollbar(): void {
    this.scrollState.updateQuestionsScrollbar(
      this.questionsList?.nativeElement,
      this.questionsTrack?.nativeElement,
      this.questionsThumb?.nativeElement
    );
  }

  /**
   * Recalculates both scrollbars after the viewport changes size.
   * @returns {void} No value.
   */
  @HostListener('window:resize')
  onQuestionsViewportResize(): void {
    this.updateQuestionsScrollbar();
    this.updateResultsScrollbar();
  }

  /**
   * Starts dragging the survey-question scrollbar thumb.
   * @param {PointerEvent} event - Pointer event that starts the drag.
   * @returns {void} No value.
   */
  startQuestionsDragging(event: PointerEvent): void {
    this.scrollState.startQuestionsDragging(event, this.questionsList?.nativeElement);
  }

  /**
   * Moves the question list while its scrollbar thumb is being dragged.
   * @param {PointerEvent} event - Current pointer movement event.
   * @returns {void} No value.
   */
  @HostListener('document:pointermove', ['$event'])
  onQuestionsThumbDrag(event: PointerEvent): void {
    this.scrollState.onQuestionsThumbDrag(
      event,
      this.questionsList?.nativeElement,
      this.questionsTrack?.nativeElement,
      this.questionsThumb?.nativeElement
    );
  }

  /**
   * Stops dragging both scrollbars after pointer release or cancellation.
   * @returns {void} No value.
   */
  @HostListener('document:pointerup')
  @HostListener('document:pointercancel')
  stopQuestionsDragging(): void {
    this.scrollState.stopDragging();
  }

  /**
   * Recalculates the custom results scrollbar from its scroll dimensions.
   * @returns {void} No value.
   */
  updateResultsScrollbar(): void {
    this.scrollState.updateResultsScrollbar(
      this.showResults(),
      window.innerWidth,
      this.resultsList?.nativeElement,
      this.resultsTrack?.nativeElement,
      this.resultsThumb?.nativeElement
    );
  }

  /**
   * Starts dragging the survey-results scrollbar thumb.
   * @param {PointerEvent} event - Pointer event that starts the drag.
   * @returns {void} No value.
   */
  startResultsDragging(event: PointerEvent): void {
    this.scrollState.startResultsDragging(event, this.resultsList?.nativeElement);
  }

  /**
   * Moves the results area while its scrollbar thumb is being dragged.
   * @param {PointerEvent} event - Current pointer movement event.
   * @returns {void} No value.
   */
  @HostListener('document:pointermove', ['$event'])
  onResultsThumbDrag(event: PointerEvent): void {
    this.scrollState.onResultsThumbDrag(
      event,
      this.resultsList?.nativeElement,
      this.resultsTrack?.nativeElement,
      this.resultsThumb?.nativeElement
    );
  }

  /**
   * Loads questions, answers, statistics, and the survey record.
   * @param {number} id - ID of the survey to load.
   * @returns {Promise<void>} Promise that resolves after the survey data has loaded.
   */
  async loadSurveyData(id: number): Promise<void> {
    await this.supabase.getQuestions(id);
    await this.supabase.getAnswersForSurvey(id);
    await this.supabase.getSurveyStatistics();
    this.responseChannel = subscribeToLiveResults(
      this.supabase,
      id,
      () => this.updateResultsScrollbar()
    );
    const survey = await fetchSurvey(this.supabase, id);
    if (survey) this.survey.set(survey);
  }

  /**
   * Removes the realtime subscription when the detail view is closed.
   * @returns {void} No value.
   */
  ngOnDestroy(): void {
    this.clearCompletedOverlayTimer();
    if (this.responseChannel) {
      void this.supabase.supabase.removeChannel(this.responseChannel);
    }
  }

  /**
   * Updates selected answers for a question according to its selection mode.
   * @param {number} questionId - ID of the question being answered.
   * @param {number} answerId - ID of the answer being selected or cleared.
   * @param {Event} event - Change event from the answer input.
   * @param {boolean} allowMultiple - Whether the question allows multiple answers.
   * @returns {void} No value.
   */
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

  /**
   * Saves valid responses while keeping the submitted selections visible.
   * @returns {Promise<void>} Promise that resolves after the response submission flow finishes.
   */
  async completeSurvey(): Promise<void> {
    if (!await this.submitSurveyResponses()) return;
    this.showSubmissionCompleteState();
    await this.refreshSurveyStatistics();
  }

  /**
   * Validates and inserts the current answer selections.
   * @returns {Promise<boolean>} Whether the response was successfully submitted.
   */
  private async submitSurveyResponses(): Promise<boolean> {
    if (this.hasSubmittedResponse) return false;
    if (!canSubmitResponses(
      () => this.isSurveyClosed,
      () => this.areAllQuestionsAnswered(),
      () => this.showIncompleteAnswersOverlay = true
    )) return false;
    return insertResponses(this.supabase, this.supabase.questions(), this.selectedAnswers());
  }

  /**
   * Updates the submitted state and displays its confirmation overlay.
   * @returns {void} No value.
   */
  private showSubmissionCompleteState(): void {
    this.hasSubmittedResponse = true;
    storeSubmittedAnswers(this.survey()?.id, this.selectedAnswers());
    this.showCompletedOverlay.set(true);
    this.completedOverlayTimer = setTimeout(() => {
      this.completedOverlayTimer = null;
      this.closeCompletedOverlay();
    }, COMPLETED_OVERLAY_DURATION_MS);
  }

  /**
   * Reloads survey statistics and refreshes the results scrollbar.
   * @returns {Promise<void>} Promise that resolves after statistics have loaded.
   */
  private async refreshSurveyStatistics(): Promise<void> {
    await this.supabase.getSurveyStatistics();
    requestAnimationFrame(() => this.updateResultsScrollbar());
  }

  /**
   * Closes the completion confirmation from its close button or backdrop.
   * @returns {void} No value.
   */
  closeCompletedOverlay(): void {
    this.clearCompletedOverlayTimer();
    this.showCompletedOverlay.set(false);
    this.showIncompleteAnswersOverlay = false;
  }

  /**
   * Cancels the automatic dismissal timer for the completion overlay.
   * @returns {void} No value.
   */
  private clearCompletedOverlayTimer(): void {
    if (this.completedOverlayTimer === null) return;
    clearTimeout(this.completedOverlayTimer);
    this.completedOverlayTimer = null;
  }

  /**
   * Closes the completion confirmation with Escape.
   * @returns {void} No value.
   */
  @HostListener('document:keydown.escape')
  closeCompletedOverlayOnEscape(): void {
    this.closeCompletedOverlay();
  }

  /**
   * Formats a stored date as DD.MM.YYYY, or returns an empty string.
   * @param {string | null} date - Stored date value, or null.
   * @returns {string} Formatted date, or an empty string when no date is set.
   */
  formatDate(date: string | null): string {
    return formatSurveyDate(date);
  }

  /**
   * Converts a category slug into a display label.
   * @param {string | null} category - Stored category slug, or null.
   * @returns {string} Human-readable category label, or an empty string.
   */
  formatCategory(category: string | null): string {
    return formatSurveyCategory(category);
  }

  /**
   * Reports whether the survey has saved votes or pending answer selections.
   * @returns {boolean} Whether any saved votes or pending selections exist.
   */
  hasVotes(): boolean {
    return hasSurveyVotes(this.supabase.statistics(), this.selectedAnswers());
  }

  /**
   * Returns result percentages including the current unsaved selections.
   * @param {number} questionId - ID of the question whose result is requested.
   * @param {number} answerId - ID of the answer whose percentage is requested.
   * @returns {number} Percentage of votes for the answer, including its pending preview vote.
   */
  getAnswerPercentage(questionId: number, answerId: number): number {
    return getSurveyAnswerPercentage(
      questionId,
      answerId,
      this.hasSubmittedResponse,
      this.selectedAnswers(),
      this.supabase.statistics(),
      this.supabase.getTotalVotes(questionId)
    );
  }

  /**
   * Opens or closes the survey results section.
   * @returns {void} No value.
   */
  toggleResults(): void {
    this.showResults.update(isOpen => !isOpen);
    requestAnimationFrame(() => this.updateResultsScrollbar());
  }

  /**
   * Opens the create-survey overlay.
   * @returns {void} No value.
   */
  openSurveyOverlay(): void {
    this.showSurveyOverlay = true;
  }

  /**
   * Closes the create-survey overlay.
   * @returns {void} No value.
   */
  closeSurveyOverlay(): void {
    this.showSurveyOverlay = false;
  }

  /**
   * Checks that every survey question has at least one selected answer.
   * @returns {boolean} Whether every question has a selected answer.
   */
  areAllQuestionsAnswered(): boolean {
    return areSurveyQuestionsAnswered(this.supabase.questions(), this.selectedAnswers());
  }
}
