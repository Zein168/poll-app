import { Injectable, signal } from '@angular/core';

import { Supabase } from '../services/supabase';
import { SurveyQuestion } from './survey.models';
import { formatDate, isEndDateValid } from './survey-date';
import { saveSurvey } from './survey-publish';
import { validateSurvey as validateSurveyData } from './survey-validation';
import {
  addAnswer,
  addQuestion,
  clearQuestion,
  deleteQuestion,
  updateAnswer,
  updateMultipleAnswers,
  updateQuestion,
  updateSurveyTitle
} from './new-survey-logic';

@Injectable()
export class SurveyFormState {
  endDateDisplay = signal('');
  endDateError = signal(false);
  questionErrors = signal<number[]>([]);
  answerErrors = signal<number[]>([]);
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

  formatDate(event: Event): void {
    formatDate(
      event,
      value => this.endDateDisplay.set(value),
      value => this.endDate.set(value),
      value => this.endDateError.set(value)
    );
  }

  clearEndDate(): void {
    this.endDateDisplay.set('');
    this.endDate.set('');
    this.endDateError.set(false);
  }

  validateForPublish(): boolean {
    const isSurveyValid = this.validateSurveyFields();
    const isDateValid = isEndDateValid(this.endDate());
    this.endDateError.set(!isDateValid);

    return isSurveyValid && isDateValid;
  }

  private validateSurveyFields(): boolean {
    return validateSurveyData(
      this.surveyTitle(),
      this.questions(),
      value => this.surveyTitleError.set(value),
      value => this.questionErrors.set(value),
      value => this.answerErrors.set(value)
    );
  }

  async save(supabase: Supabase): Promise<number | null> {
    return saveSurvey(
      supabase,
      this.surveyTitle(),
      this.description(),
      this.endDate(),
      this.category(),
      this.questions()
    );
  }

  toggleCategoryDropdown(): void {
    this.categoryDropdownOpen = !this.categoryDropdownOpen;
  }

  selectCategory(value: string): void {
    this.category.set(value);
    this.categoryDropdownOpen = false;
  }

  getSelectedCategoryLabel(): string {
    return this.categories.find(item => item.value === this.category())?.label || '';
  }

  updateSurveyTitle(event: Event): void {
    updateSurveyTitle(event, this.surveyTitle, this.surveyTitleError);
  }

  addAnswer(questionId: number, updateScrollbar: (id: number) => void): void {
    addAnswer(
      this.questions,
      questionId,
      { value: this.nextAnswerId },
      updateScrollbar
    );
    this.nextAnswerId++;
  }

  addQuestion(scrollToNewQuestion: () => void): void {
    addQuestion(
      this.questions,
      { value: this.nextQuestionId },
      { value: this.nextAnswerId },
      scrollToNewQuestion
    );
    this.nextQuestionId++;
    this.nextAnswerId += 2;
  }

  updateQuestion(questionId: number, text: string): void {
    updateQuestion(this.questions, questionId, text);
  }

  updateAnswer(questionId: number, answerId: number, text: string): void {
    updateAnswer(this.questions, questionId, answerId, text);
  }

  updateMultipleAnswers(questionId: number, checked: boolean): void {
    updateMultipleAnswers(this.questions, questionId, checked);
  }

  deleteQuestion(questionId: number, index: number): void {
    deleteQuestion(this.questions, questionId, index);
  }

  clearQuestion(questionId: number): void {
    clearQuestion(this.questions, questionId);
  }
}
