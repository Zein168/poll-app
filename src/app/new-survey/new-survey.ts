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

  ngAfterViewChecked(): void {
    this.form.questions().forEach(question => {
      this.updateAnswerScrollbar(question.id);
    });
  }

  ngAfterViewInit(): void {
    this.surveyNameInput?.nativeElement.focus();
  }

  goToSurveyDetails(): void {
    if (this.createdSurveyId === null) return;
    this.router.navigate(['/survey', this.createdSurveyId]);
  }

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

  updateScrollbar(): void {
    if (!this.questionsScroll || !this.scrollTrack || !this.scrollThumb) return;
    this.thumbTop = updateScrollbarUtil(
      this.questionsScroll.nativeElement,
      this.scrollTrack.nativeElement,
      this.scrollThumb.nativeElement
    );
  }

  startDragging(event: PointerEvent): void {
    if (!this.questionsScroll || !this.scrollTrack || !this.scrollThumb) return;
    this.isDragging = true;
    const result = startDraggingUtil(event, this.questionsScroll.nativeElement);
    this.startY = result.startY;
    this.startScrollTop = result.startScrollTop;
  }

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

  scrollToNewQuestion(): void {
    scrollToNewQuestionUtil(this.questionsScroll?.nativeElement);
  }

  updateAnswerScrollbar(questionId: number): void {
    updateAnswerScrollbarUtil(questionId);
  }

  startAnswerDragging(event: PointerEvent, questionId: number): void {
    const result = startAnswerDraggingUtil(event, questionId);
    if (!result) return;
    this.answerDraggingId = result.questionId;
    this.answerStartY = result.startY;
    this.answerStartScrollTop = result.startScrollTop;
  }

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

  @HostListener('document:pointerup')
  stopAnswerDragging(): void {
    this.answerDraggingId = null;
  }

  @HostListener('window:pointerup')
  @HostListener('window:pointercancel')
  @HostListener('window:blur')
  stopDragging(): void {
    this.isDragging = false;
  }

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

  addAnswer(questionId: number): void {
    this.form.addAnswer(questionId);
    requestAnimationFrame(() => this.updateAnswerScrollbar(questionId));
  }

  addQuestion(): void {
    this.form.addQuestion();
    this.scrollToNewQuestion();
  }
}
