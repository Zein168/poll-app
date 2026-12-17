import { Injectable, signal, WritableSignal } from '@angular/core';

import { Supabase } from '../../services/supabase';

import {
  addAnswer,
  addQuestion,
  clearOrDeleteAnswer,
  clearQuestion,
  deleteQuestion,
  sanitizeSurveyTitle,
  updateAnswer,
  updateMultipleAnswers,
  updateQuestion,
} from '../logic/new-survey-logic';
import { SurveyQuestion } from '../models/survey.models';
import { formatDateInput, isEndDateValid } from '../utils/survey-date';
import { saveSurvey } from '../logic/survey-publish';
import { validateSurvey as validateSurveyData } from '../logic/survey-validation';

const FIRST_QUESTION_ID = 1;
const NEXT_QUESTION_ID = 2;
const FIRST_ANSWER_ID = 1;
const SECOND_ANSWER_ID = 2;
const NEXT_ANSWER_ID = 3;
const INITIAL_ANSWER_COUNT = 2;

type SurveyCategory = {
  value: string;
  label: string;
};

@Injectable()
export class SurveyFormState {
  endDateDisplay: WritableSignal<string> = signal<string>('');
  endDateError: WritableSignal<boolean> = signal<boolean>(false);
  categoryError: WritableSignal<boolean> = signal<boolean>(false);
  questionErrors: WritableSignal<number[]> = signal<number[]>([]);
  answerErrors: WritableSignal<number[]> = signal<number[]>([]);
  surveyTitle: WritableSignal<string> = signal<string>('');
  surveyTitleError: WritableSignal<boolean> = signal<boolean>(false);
  description: WritableSignal<string> = signal<string>('');
  endDate: WritableSignal<string> = signal<string>('');
  category: WritableSignal<string> = signal<string>('');
  questions: WritableSignal<SurveyQuestion[]> = signal<SurveyQuestion[]>([
    {
      id: FIRST_QUESTION_ID,
      text: '',
      allowMultipleAnswers: false,
      answers: [
        { id: FIRST_ANSWER_ID, text: '' },
        { id: SECOND_ANSWER_ID, text: '' },
      ],
    },
  ]);

  private nextQuestionId: number = NEXT_QUESTION_ID;
  private nextAnswerId: number = NEXT_ANSWER_ID;

  categoryDropdownOpen: boolean = false;
  categoryDropdownHovered: boolean = false;

  readonly categories: SurveyCategory[] = [
    { value: 'team-activities', label: 'Team Activities' },
    { value: 'health-wellness', label: 'Health & Wellness' },
    { value: 'gaming-entertainment', label: 'Gaming & Entertainment' },
    { value: 'education-learning', label: 'Education & Learning' },
    { value: 'lifestyle-preferences', label: 'Lifestyle & Preferences' },
    { value: 'technology-innovation', label: 'Technology & Innovation' },
  ];

  /** Formats a typed date and synchronizes its display and validation state. */
  formatDate(event: Event): void {
    const input = event.target as HTMLInputElement;
    const formattedValue = formatDateInput(input.value);

    input.value = formattedValue;
    this.endDateDisplay.set(formattedValue);
    this.endDate.set(formattedValue);
    if (isEndDateValid(formattedValue)) this.endDateError.set(false);
  }

  /** Clears the date value, its display string, and any date error. */
  clearEndDate(): void {
    this.endDateDisplay.set('');
    this.endDate.set('');
    this.endDateError.set(false);
  }

  /** Validates required survey fields and the optional end date before publishing. */
  validateForPublish(): boolean {
    this.clearMeaninglessRequiredText();
    const isSurveyValid = this.validateSurveyFields();
    const isCategoryValid = !!this.category().trim();
    const isDateValid = isEndDateValid(this.endDate());
    this.categoryError.set(!isCategoryValid);
    this.endDateError.set(!isDateValid);

    return isSurveyValid && isCategoryValid && isDateValid;
  }

  /** Clears required fields containing only whitespace or punctuation before showing errors. */
  private clearMeaninglessRequiredText(): void {
    const hasMeaningfulText = (value: string): boolean => /\p{L}/u.test(value);
    if (!hasMeaningfulText(this.surveyTitle())) this.surveyTitle.set('');
    this.questions.update(questions => questions.map(question => ({
      ...question,
      text: hasMeaningfulText(question.text) ? question.text : '',
      answers: question.answers.map(answer => ({
        ...answer,
        text: hasMeaningfulText(answer.text) ? answer.text : '',
      })),
    })));
  }

  /** Validates title, question, and answer fields and updates their errors. */
  private validateSurveyFields(): boolean {
    return validateSurveyData(
      this.surveyTitle(),
      this.questions(),
      value => this.surveyTitleError.set(value),
      value => this.questionErrors.set(value),
      value => this.answerErrors.set(value)
    );
  }

  /** Saves the current form data and returns the created survey ID. */
  async save(supabase: Supabase): Promise<number> {
    return saveSurvey(
      supabase,
      this.surveyTitle(),
      this.description(),
      this.endDate(),
      this.category(),
      this.questions()
    );
  }

  /** Opens or closes the category dropdown. */
  toggleCategoryDropdown(): void {
    this.categoryDropdownOpen = !this.categoryDropdownOpen;
  }

  /** Selects a category and closes the dropdown. */
  selectCategory(value: string): void {
    this.category.set(value);
    this.categoryError.set(false);
    this.categoryDropdownOpen = false;
  }

  /** Returns the label matching the selected category value. */
  getSelectedCategoryLabel(): string {
    return this.categories.find(item => item.value === this.category())?.label || '';
  }

  /** Sanitizes the title input and clears its validation error. */
  updateSurveyTitle(event: Event): void {
    const input = event.target as HTMLInputElement;
    const title = sanitizeSurveyTitle(input.value);

    input.value = title;
    this.surveyTitle.set(title);
    if (title.trim()) this.surveyTitleError.set(false);
  }

  /** Adds an answer to a question and advances the answer ID counter. */
  addAnswer(questionId: number): void {
    addAnswer(
      this.questions,
      questionId,
      { value: this.nextAnswerId }
    );
    this.nextAnswerId++;
  }

  /** Adds a question and advances question and answer ID counters. */
  addQuestion(): void {
    addQuestion(
      this.questions,
      { value: this.nextQuestionId },
      { value: this.nextAnswerId }
    );
    this.nextQuestionId++;
    this.nextAnswerId += INITIAL_ANSWER_COUNT;
  }

  /** Updates the text of the specified question. */
  updateQuestion(questionId: number, text: string): void {
    updateQuestion(this.questions, questionId, text);
    const question = this.questions().find(item => item.id === questionId);
    if (text.trim() && question && question.answers.length >= 2) {
      this.questionErrors.update(errors => errors.filter(id => id !== questionId));
    }
  }

  /** Updates the text of the specified answer. */
  updateAnswer(questionId: number, answerId: number, text: string): void {
    updateAnswer(this.questions, questionId, answerId, text);
    if (text.trim()) {
      this.answerErrors.update(errors => errors.filter(id => id !== answerId));
    }
  }

  /** Clears an answer or deletes it when allowed for that question. */
  clearOrDeleteAnswer(
    questionId: number,
    answerId: number,
    allowFirstAnswersToBeDeleted: boolean = false
  ): void {
    if (clearOrDeleteAnswer(this.questions, questionId, answerId, allowFirstAnswersToBeDeleted)) {
      this.answerErrors.update(errors => errors.filter(id => id !== answerId));
    }
  }

  /** Sets whether a question accepts multiple answers. */
  updateMultipleAnswers(questionId: number, checked: boolean): void {
    updateMultipleAnswers(this.questions, questionId, checked);
  }

  /** Deletes a question unless it is the required first question. */
  deleteQuestion(questionId: number, index: number): void {
    deleteQuestion(this.questions, questionId, index);
  }

  /** Clears a question first, then deletes it when its text is already empty. */
  clearOrDeleteQuestion(questionId: number, index: number): void {
    const question = this.questions().find(item => item.id === questionId);
    if (index === 0 || question?.text.trim()) this.clearQuestion(questionId);
    else this.deleteQuestion(questionId, index);
  }

  /** Clears a question's text and all of its answer text. */
  clearQuestion(questionId: number): void {
    clearQuestion(this.questions, questionId);
  }
}
