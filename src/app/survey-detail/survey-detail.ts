import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Supabase } from '../services/supabase';
import { NewSurvey } from '../new-survey/new-survey';

@Component({
  selector: 'app-survey-detail',
  imports: [NewSurvey, RouterLink],
  templateUrl: './survey-detail.html',
  styleUrl: './survey-detail.scss',
})

export class SurveyDetail implements OnInit {
  supabase = inject(Supabase);
  route = inject(ActivatedRoute);
  survey = signal<{
    id: number;
    title: string;
    description: string | null;
    end_date: string | null;
    status: string;
    created_at: string;
    categories: string | null;
  } | null>(null);
  isLoading = signal(true);
  showResults = signal(false);

  /** Reports whether the survey is inactive or its end date has passed. */
  get isSurveyClosed(): boolean {
    const currentSurvey = this.survey();
    if (!currentSurvey) return false;
    return currentSurvey.status !== 'active' ||
      this.hasPastEndDate(currentSurvey.end_date);
  }

  /** Checks whether the survey end date is earlier than today. */
  private hasPastEndDate(endDate: string | null): boolean {
    return endDate !== null && endDate.slice(0, 10) < this.getTodayString();
  }

  /** Returns today's date in YYYY-MM-DD format. */
  private getTodayString(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  selectedAnswers = signal<Record<number, number[]>>({});

  /** Loads survey data when the route contains a valid survey ID. */
  async ngOnInit(): Promise<void> {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isInteger(id) || id <= 0) {
      this.isLoading.set(false);
      return;
    }

    try {
      await this.loadSurveyData(id);
    } finally {
      setTimeout(() => this.isLoading.set(false), 0);
    }
  }

  /** Loads questions, answers, statistics, and the survey record. */
  async loadSurveyData(id: number) {
    await this.supabase.getQuestions(id);
    await this.supabase.getAnswersForSurvey(id);
    await this.supabase.getSurveyStatistics();
    const survey = await this.fetchSurvey(id);
    if (survey) this.survey.set(survey);
  }

  /** Fetches one survey record by ID, returning null when it cannot be loaded. */
  private async fetchSurvey(id: number) {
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
    checked: boolean,
    allowMultiple: boolean
  ) {
    this.selectedAnswers.update(selected =>
      this.getUpdatedAnswers(selected, questionId, answerId, checked, allowMultiple)
    );
  }

  /** Returns the updated answer selections for one question. */
  private getUpdatedAnswers(
    selected: Record<number, number[]>,
    questionId: number,
    answerId: number,
    checked: boolean,
    allowMultiple: boolean
  ): Record<number, number[]> {
    const currentAnswers = selected[questionId] ?? [];
    const nextAnswers = this.getNextSelectedAnswers(currentAnswers, answerId, checked, allowMultiple);
    return { ...selected, [questionId]: nextAnswers };
  }

  /** Calculates the next answer IDs for single- or multiple-answer questions. */
  private getNextSelectedAnswers(
    current: number[],
    answerId: number,
    checked: boolean,
    allowMultiple: boolean
  ): number[] {
    if (!allowMultiple) return checked ? [answerId] : [];
    return checked ? [...current, answerId] : current.filter(id => id !== answerId);
  }

  /** Saves valid responses, refreshes statistics, and clears the selections. */
  async completeSurvey(): Promise<void> {
    if (!this.canSubmitResponses() || !await this.insertResponses()) return;
    await this.supabase.getSurveyStatistics();
    this.selectedAnswers.set({});
  }

  /** Checks that the survey is open and every question has an answer. */
  private canSubmitResponses(): boolean {
    if (this.isSurveyClosed) {
      alert('This survey has already ended.');
      return false;
    }
    return this.areAllQuestionsAnswered();
  }

  /** Inserts the selected responses and reports whether the insert succeeded. */
  private async insertResponses(): Promise<boolean> {
    const responseData = this.createResponseData(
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
    if (!date) return '';

    const [year, month, day] = date.split('T')[0].split('-');
    return `${day}.${month}.${year}`;
  }

  /** Converts a category slug into a display label. */
  formatCategory(category: string | null): string {
    if (!category) return '';

    return category
      .split(/[-&]/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  /** Reports whether any survey statistic contains at least one vote. */
  hasVotes(): boolean {
    return this.supabase.statistics().some(item => item.votes > 0);
  }

  /** Opens or closes the survey results section. */
  toggleResults(): void {
    this.showResults.update(isOpen => !isOpen);
  }

  showSurveyOverlay = false;

  /** Opens the create-survey overlay. */
  openSurveyOverlay() {
    this.showSurveyOverlay = true;
  }

  /** Closes the create-survey overlay. */
  closeSurveyOverlay() {
    this.showSurveyOverlay = false;
  }

  /** Builds database response rows from the selected answers. */
  createResponseData(
    questions: any[],
    selected: Record<number, number[]>
  ) {
    return questions.flatMap(question =>
      (selected[Number(question.id)] ?? []).map(answerId => ({
        question_id: question.id,
        answer_id: answerId,
        participant_id: null
      }))
    );
  }

  /** Checks that every survey question has at least one selected answer. */
  areAllQuestionsAnswered(): boolean {
    const questions = this.supabase.questions();
    const selected = this.selectedAnswers();

    return questions.every(
      question => selected[question.id]?.length > 0
    );
  }
}
