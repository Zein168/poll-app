import {
  AfterViewChecked,
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  inject,
  output,
  signal,
  ViewChild
} from '@angular/core';

import { Router } from '@angular/router';
import { Supabase } from '../services/supabase';
import { SurveySaveError } from './survey-publish';
import { SurveyFormState } from './survey-form-state';
import {
  onAnswerDrag as onAnswerDragUtil,
  onDrag as onDragUtil,
  startAnswerDragging as startAnswerDraggingUtil,
  startDragging as startDraggingUtil,
  scrollToNewQuestion as scrollToNewQuestionUtil,
  updateAnswerScrollbar as updateAnswerScrollbarUtil,
  updateScrollbar as updateScrollbarUtil
} from './survey-scroll';

@Component({
  selector: 'app-new-survey',
  standalone: true,
  imports: [],
  providers: [SurveyFormState],
  templateUrl: './new-survey.html',
  styleUrl: './new-survey.scss',
})
export class NewSurvey implements AfterViewChecked, AfterViewInit {
  readonly form = inject(SurveyFormState);

  private answerDraggingId: number | null = null;
  private answerStartY = 0;
  private answerStartScrollTop = 0;

  showSuccessOverlay = signal(false);
  closeOverlay = output<void>();
  surveySaved = output<void>();
  supabase = inject(Supabase);
  router = inject(Router);
  createdSurveyId: number | null = null;

  @ViewChild('questionsScroll')
  questionsScroll?: ElementRef<HTMLDivElement>;

  @ViewChild('scrollTrack')
  scrollTrack?: ElementRef<HTMLDivElement>;

  @ViewChild('scrollThumb')
  scrollThumb?: ElementRef<HTMLDivElement>;

  thumbTop = 0;
  thumbHeight = 60;
  isDragging = false;
  startY = 0;
  startScrollTop = 0;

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
    if (event.key !== 'Tab') return;

    const focusableElements = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.new-survey button:not([disabled]), .new-survey input:not([disabled]), .new-survey textarea:not([disabled]), .new-survey [tabindex]:not([tabindex="-1"])'
      )
    ).filter(element => element.getClientRects().length > 0);

    if (focusableElements.length === 0) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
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

    try {
      const surveyId = await this.form.save(this.supabase);
      this.createdSurveyId = surveyId;
      this.showSuccessOverlay.set(true);
      this.surveySaved.emit();
    } catch (error) {
      console.error('Survey publish error:', error);
      alert(
        error instanceof SurveySaveError
          ? error.userMessage
          : 'Error saving survey.'
      );
    }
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
