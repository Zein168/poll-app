import {
  Component, signal, inject, output,
  ViewChild,
  ElementRef,
  HostListener,
  AfterViewChecked,
  AfterViewInit
} from '@angular/core';

import { Supabase } from '../services/supabase';
import { Router } from '@angular/router';
import { SurveyQuestion } from './survey.models';
import { isEndDateValid, formatDate } from './survey-date';
import { saveSurvey } from './survey-publish';

import {
  validateSurvey,
  validateSurveyTitle,
  validateQuestions
} from './survey-validation';

import {
  updateScrollbar as updateScrollbarUtil,
  startDragging as startDraggingUtil,
  onDrag as onDragUtil,
  scrollToNewQuestion as scrollToNewQuestionUtil,
  updateAnswerScrollbar as updateAnswerScrollbarUtil,
  startAnswerDragging as startAnswerDraggingUtil,
  onAnswerDrag as onAnswerDragUtil
} from './survey-scroll';

@Component({
  selector: 'app-new-survey',
  standalone: true,
  imports: [],
  templateUrl: './new-survey.html',
  styleUrl: './new-survey.scss',
})

export class NewSurvey implements AfterViewChecked, AfterViewInit {
  private answerDraggingId: number | null = null;
  private answerStartY = 0;
  private answerStartScrollTop = 0;
  endDateDisplay = signal('');
  endDateError = signal(false);
  questionErrors = signal<number[]>([]);
  answerErrors = signal<number[]>([]);
  showSuccessOverlay = signal(false);
  closeOverlay = output<void>();
  surveySaved = output<void>();
  supabase = inject(Supabase);
  router = inject(Router);
  createdSurveyId: number | null = null;
  surveyTitle = signal('');
  surveyTitleError = signal(false);
  description = signal('');
  endDate = signal('');
  category = signal('');
  questions = signal<SurveyQuestion[]>([
    {
      id: 1,
      text: '',
      allowMultipleAnswers: false,
      answers: [
        { id: 1, text: '' },
        { id: 2, text: '' },
      ],
    },
  ]);

  private nextQuestionId = 2;
  private nextAnswerId = 3;

  updateSurveyTitle(event: Event) {
    const input = event.target as HTMLInputElement;

    const filteredTitle = input.value.replace(/[^\p{L}\s]/gu, '');

    input.value = filteredTitle;
    this.surveyTitle.set(filteredTitle);

    this.surveyTitleError.set(false);
  }

  addAnswer(questionId: number) {
    this.questions.update(questions =>
      questions.map(question =>
        question.id === questionId
          ? {
            ...question,
            answers: question.answers.length < 6
              ? [
                ...question.answers,
                { id: this.nextAnswerId++, text: '' },
              ]
              : question.answers,
          }
          : question
      )
    );
    requestAnimationFrame(() => {
      this.updateAnswerScrollbar(questionId);
    });
  }

  addQuestion() {
    this.questions.update(questions => [
      ...questions,
      {
        id: this.nextQuestionId++,
        text: '',
        allowMultipleAnswers: false,
        answers: [
          { id: this.nextAnswerId++, text: '' },
          { id: this.nextAnswerId++, text: '' },
        ],
      },
    ]);
    this.scrollToNewQuestion();
  }

  updateQuestion(questionId: number, text: string) {
    this.questions.update(questions =>
      questions.map(question =>
        question.id === questionId
          ? { ...question, text }
          : question
      )
    );
  }

  updateAnswer(questionId: number, answerId: number, text: string) {
    this.questions.update(questions =>
      questions.map(question =>
        question.id === questionId
          ? {
            ...question,
            answers: question.answers.map(answer =>
              answer.id === answerId
                ? { ...answer, text }
                : answer
            ),
          }
          : question
      )
    );
  }

  updateMultipleAnswers(questionId: number, checked: boolean) {
    this.questions.update(questions =>
      questions.map(question =>
        question.id === questionId
          ? { ...question, allowMultipleAnswers: checked }
          : question
      )
    );
  }


  categoryDropdownOpen = false;
  categoryDropdownHovered = false;

  categories = [
    { value: 'all-survey', label: 'All Survey' },
    { value: 'team-activities', label: 'Team Activities' },
    { value: 'health-wellness', label: 'Health & Wellness' },
    { value: 'gaming-entertainment', label: 'Gaming & Entertainment' },
    { value: 'education-learning', label: 'Education & Learning' },
    { value: 'lifestyle-preferences', label: 'Lifestyle & Preferences' },
    { value: 'technology-innovation', label: 'Technology & Innovation' },
  ];

  toggleCategoryDropdown() {
    this.categoryDropdownOpen = !this.categoryDropdownOpen;
  }

  selectCategory(value: string) {
    this.category.set(value);
    this.categoryDropdownOpen = false;
  }

  getSelectedCategoryLabel(): string {
    return this.categories.find(
      item => item.value === this.category()
    )?.label || '';
  }

  deleteQuestion(questionId: number, index: number): void {
    this.questions.update((questions) => {
      if (index === 0) {
        return questions;
      }

      return questions.filter(
        (question) => question.id !== questionId
      );
    });
  }

  clearQuestion(questionId: number): void {
    this.questions.update(questions =>
      questions.map(question =>
        question.id === questionId
          ? {
            ...question,
            text: '',
            answers: question.answers.map(answer => ({
              ...answer,
              text: '',
            })),
          }
          : question
      )
    );
  }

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

  ngAfterViewChecked(): void {
    this.questions().forEach(question => {
      this.updateAnswerScrollbar(question.id);
    });
  }

  goToSurveyDetails() {
    if (this.createdSurveyId === null) return;
    this.router.navigate(['/survey', this.createdSurveyId]);
  }

  @ViewChild('surveyNameInput')
  surveyNameInput?: ElementRef<HTMLInputElement>;

  ngAfterViewInit(): void {
    this.surveyNameInput?.nativeElement.focus();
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

  formatDate(event: Event) {
    formatDate(
      event,
      value => this.endDateDisplay.set(value),
      value => this.endDate.set(value),
      value => this.endDateError.set(value)
    );
  }

  isEndDateValid(): boolean {
    return isEndDateValid(this.endDate());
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

    const result = startDraggingUtil(
      event,
      this.questionsScroll.nativeElement
    );

    this.startY = result.startY;
    this.startScrollTop = result.startScrollTop;
  }

  onDrag(event: PointerEvent): void {
    if (
      !this.isDragging ||
      !this.questionsScroll ||
      !this.scrollTrack ||
      !this.scrollThumb
    ) return;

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

  validateSurvey(): boolean {
    return validateSurvey(
      this.surveyTitle(),
      this.questions(),
      value => this.surveyTitleError.set(value),
      value => this.questionErrors.set(value),
      value => this.answerErrors.set(value)
    );
  }
  async publishSurvey(): Promise<void> {
    const isSurveyValid = this.validateSurvey();
    const isDateValid = this.isEndDateValid();

    this.endDateError.set(!isDateValid);

    if (!isSurveyValid || !isDateValid) return;

    const surveyId = await saveSurvey(
      this.supabase,
      this.surveyTitle(),
      this.description(),
      this.endDate(),
      this.category(),
      this.questions()
    );

    if (surveyId === null) return;

    this.createdSurveyId = surveyId;
    this.showSuccessOverlay.set(true);
    this.surveySaved.emit();
  }
}
