import {
  AfterViewChecked,
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  inject,
  output,
  OutputEmitterRef,
  signal,
  ViewChild,
  WritableSignal,
} from '@angular/core';
import { Router } from '@angular/router';

import { Supabase } from '../services/supabase';
import { SurveyFormState } from './survey-form-state';
import { SurveySaveError } from './survey-publish';
import {
  onAnswerDrag as onAnswerDragUtil,
  onDrag as onDragUtil,
  startAnswerDragging as startAnswerDraggingUtil,
  startDragging as startDraggingUtil,
  scrollToNewQuestion as scrollToNewQuestionUtil,
  updateAnswerScrollbar as updateAnswerScrollbarUtil,
  updateScrollbar as updateScrollbarUtil,
} from './survey-scroll';

const DIALOG_FOCUSABLE_SELECTOR =
  '.new-survey button:not([disabled]), .new-survey input:not([disabled]), .new-survey textarea:not([disabled]), .new-survey [tabindex]:not([tabindex="-1"])';
const TAB_KEY = 'Tab';
const FIRST_FOCUSABLE_INDEX = 0;
const LAST_INDEX_OFFSET = 1;
const MIN_VISIBLE_RECT_COUNT = 0;
const INITIAL_SCROLL_POSITION = 0;
const INITIAL_THUMB_HEIGHT = 60;

@Component({
  selector: 'app-new-survey',
  standalone: true,
  imports: [],
  providers: [SurveyFormState],
  templateUrl: './new-survey.html',
  styleUrl: './new-survey.scss',
})
export class NewSurvey implements AfterViewChecked, AfterViewInit {
  readonly form: SurveyFormState = inject(SurveyFormState);

  private answerDraggingId: number | null = null;
  private answerStartY: number = INITIAL_SCROLL_POSITION;
  private answerStartScrollTop: number = INITIAL_SCROLL_POSITION;

  showSuccessOverlay: WritableSignal<boolean> = signal<boolean>(false);
  closeOverlay: OutputEmitterRef<void> = output<void>();
  surveySaved: OutputEmitterRef<void> = output<void>();
  supabase: Supabase = inject(Supabase);
  router: Router = inject(Router);
  createdSurveyId: number | null = null;

  @ViewChild('questionsScroll')
  questionsScroll?: ElementRef<HTMLDivElement>;

  @ViewChild('scrollTrack')
  scrollTrack?: ElementRef<HTMLDivElement>;

  @ViewChild('scrollThumb')
  scrollThumb?: ElementRef<HTMLDivElement>;

  thumbTop: number = INITIAL_SCROLL_POSITION;
  thumbHeight: number = INITIAL_THUMB_HEIGHT;
  isDragging: boolean = false;
  startY: number = INITIAL_SCROLL_POSITION;
  startScrollTop: number = INITIAL_SCROLL_POSITION;

  @ViewChild('surveyNameInput')
  surveyNameInput?: ElementRef<HTMLInputElement>;

  /** Refreshes answer-list scrollbars after the view updates. */
  ngAfterViewChecked(): void {
    this.form.questions().forEach(question => {
      this.updateAnswerScrollbar(question.id);
    });
  }

  /** Places initial focus in the survey title field. */
  ngAfterViewInit(): void {
    this.surveyNameInput?.nativeElement.focus();
  }

  /** Requests closing the survey dialog when Escape is pressed. */
  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    this.closeOverlay.emit();
  }

  /** Navigates to the newly created survey when it has an ID. */
  goToSurveyDetails(): void {
    if (this.createdSurveyId === null) return;
    this.router.navigate(['/survey', this.createdSurveyId]);
  }

  /** Closes the overlay and navigates to the dashboard. */
  goToDashboard(): void {
    this.closeOverlay.emit();
    this.router.navigate(['/']);
  }

  /** Keeps keyboard focus inside the survey dialog while tabbing. */
  onDialogKeydown(event: KeyboardEvent): void {
    if (event.key !== TAB_KEY) return;
    const focusableElements = this.getFocusableDialogElements();
    this.keepDialogFocus(event, focusableElements);
  }

  /** Returns visible, enabled focus targets inside the survey dialog. */
  private getFocusableDialogElements(): HTMLElement[] {
    return Array.from(
      document.querySelectorAll<HTMLElement>(DIALOG_FOCUSABLE_SELECTOR)
    ).filter(element => element.getClientRects().length > MIN_VISIBLE_RECT_COUNT);
  }

  /** Wraps keyboard focus to the opposite end of the dialog when needed. */
  private keepDialogFocus(event: KeyboardEvent, elements: HTMLElement[]): void {
    const target = this.getFocusWrapTarget(event, elements);
    if (!target) return;
    event.preventDefault();
    target.focus();
  }

  /** Finds the opposite dialog boundary when Tab reaches either end. */
  private getFocusWrapTarget(
    event: KeyboardEvent,
    elements: HTMLElement[]
  ): HTMLElement | null {
    if (elements.length === MIN_VISIBLE_RECT_COUNT) return null;
    const first = elements[FIRST_FOCUSABLE_INDEX];
    const last = elements[elements.length - LAST_INDEX_OFFSET];
    if (event.shiftKey && document.activeElement === first) return last;
    return !event.shiftKey && document.activeElement === last ? first : null;
  }

  /** Recalculates the question-list scrollbar thumb position. */
  updateScrollbar(): void {
    if (!this.questionsScroll || !this.scrollTrack || !this.scrollThumb) return;
    this.thumbTop = updateScrollbarUtil(
      this.questionsScroll.nativeElement,
      this.scrollTrack.nativeElement,
      this.scrollThumb.nativeElement
    );
  }

  /** Starts dragging the question-list scrollbar thumb. */
  startDragging(event: PointerEvent): void {
    if (!this.questionsScroll || !this.scrollTrack || !this.scrollThumb) return;
    this.isDragging = true;
    const result = startDraggingUtil(event, this.questionsScroll.nativeElement);
    this.startY = result.startY;
    this.startScrollTop = result.startScrollTop;
  }

  /** Updates the question-list scroll position while dragging. */
  onDrag(event: PointerEvent): void {
    if (!this.isDragging || !this.questionsScroll || !this.scrollTrack || !this.scrollThumb) return;
    this.thumbTop = onDragUtil(
      event,
      this.questionsScroll.nativeElement,
      this.scrollTrack.nativeElement,
      this.scrollThumb.nativeElement,
      this.startY,
      this.startScrollTop
    );
  }

  /** Scrolls the question list to the newly added question. */
  scrollToNewQuestion(): void {
    scrollToNewQuestionUtil(this.questionsScroll?.nativeElement);
  }

  /** Recalculates a question's answer-list scrollbar. */
  updateAnswerScrollbar(questionId: number): void {
    updateAnswerScrollbarUtil(questionId);
  }

  /** Starts dragging a question's answer-list scrollbar thumb. */
  startAnswerDragging(event: PointerEvent, questionId: number): void {
    const result = startAnswerDraggingUtil(event, questionId);
    if (!result) return;
    this.answerDraggingId = result.questionId;
    this.answerStartY = result.startY;
    this.answerStartScrollTop = result.startScrollTop;
  }

  /** Updates the active answer list as its thumb is dragged. */
  @HostListener('document:pointermove', ['$event'])
  onAnswerDrag(event: PointerEvent): void {
    if (this.answerDraggingId === null) return;
    onAnswerDragUtil(
      this.answerDraggingId,
      event,
      this.answerStartY,
      this.answerStartScrollTop
    );
  }

  /** Clears the active answer-thumb drag state. */
  @HostListener('document:pointerup')
  stopAnswerDragging(): void {
    this.answerDraggingId = null;
  }

  /** Stops question-thumb dragging after pointer release, cancel, or blur. */
  @HostListener('window:pointerup')
  @HostListener('window:pointercancel')
  @HostListener('window:blur')
  stopDragging(): void {
    this.isDragging = false;
  }

  /** Validates and saves the survey, then displays the success overlay. */
  async publishSurvey(): Promise<void> {
    if (!this.form.validateForPublish()) return;

    let surveyId: number;
    try {
      surveyId = await this.form.save(this.supabase);
    } catch (error) {
      this.handlePublishError(error);
      return;
    }
    this.showPublishSuccess(surveyId);
  }

  /** Stores the new survey ID and announces a successful save. */
  private showPublishSuccess(surveyId: number): void {
    this.createdSurveyId = surveyId;
    this.showSuccessOverlay.set(true);
    this.surveySaved.emit();
  }

  /** Reports a survey save error using its user-facing message. */
  private handlePublishError(error: unknown): void {
    console.error('Survey publish error:', error);
    alert(this.getPublishErrorMessage(error));
  }

  /** Returns a safe message for the survey save error. */
  private getPublishErrorMessage(error: unknown): string {
    return error instanceof SurveySaveError
      ? error.userMessage
      : 'Error saving survey.';
  }

  /** Updates the description from its textarea input. */
  onDescriptionInput(event: Event): void {
    this.form.description.set((event.target as HTMLTextAreaElement).value);
  }

  /** Updates a question from its input field. */
  onQuestionInput(questionId: number, event: Event): void {
    this.form.updateQuestion(questionId, (event.target as HTMLInputElement).value);
  }

  /** Updates a question's multiple-answer setting from its checkbox. */
  onMultipleAnswersChange(questionId: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.form.updateMultipleAnswers(questionId, checked);
  }

  /** Updates an answer from its input field. */
  onAnswerInput(questionId: number, answerId: number, event: Event): void {
    this.form.updateAnswer(
      questionId,
      answerId,
      (event.target as HTMLInputElement).value
    );
  }

  /** Adds an answer and refreshes that question's scrollbar afterward. */
  addAnswer(questionId: number): void {
    this.form.addAnswer(questionId);
    requestAnimationFrame(() => this.updateAnswerScrollbar(questionId));
  }

  /** Adds a question and scrolls the list to it. */
  addQuestion(): void {
    this.form.addQuestion();
    this.scrollToNewQuestion();
  }
}
