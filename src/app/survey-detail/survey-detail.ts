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

  get isSurveyClosed(): boolean {
    const currentSurvey = this.survey();
    if (!currentSurvey) return false;
    return currentSurvey.status !== 'active' ||
      this.hasPastEndDate(currentSurvey.end_date);
  }

  private hasPastEndDate(endDate: string | null): boolean {
    return endDate !== null && endDate.slice(0, 10) < this.getTodayString();
  }

  private getTodayString(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  selectedAnswers = signal<Record<number, number[]>>({});

  async ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isInteger(id) || id <= 0) {
      return;
    }

    await this.loadSurveyData(id);

  }

  async loadSurveyData(id: number) {
    await this.supabase.getQuestions(id);
    await this.supabase.getAnswersForSurvey(id);
    await this.supabase.getSurveyStatistics();
    const survey = await this.fetchSurvey(id);
    if (survey) this.survey.set(survey);
  }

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

  private getNextSelectedAnswers(
    current: number[],
    answerId: number,
    checked: boolean,
    allowMultiple: boolean
  ): number[] {
    if (!allowMultiple) return checked ? [answerId] : [];
    return checked ? [...current, answerId] : current.filter(id => id !== answerId);
  }

  async completeSurvey(): Promise<void> {
    if (!this.canSubmitResponses() || !await this.insertResponses()) return;
    await this.supabase.getSurveyStatistics();
    this.selectedAnswers.set({});
  }

  private canSubmitResponses(): boolean {
    if (this.isSurveyClosed) {
      alert('This survey has already ended.');
      return false;
    }
    return this.areAllQuestionsAnswered();
  }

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

  private handleResponseError(error: unknown): false {
    console.error('Response error:', error);
    alert('Error submitting your answers.');
    return false;
  }

  formatDate(date: string | null): string {
    if (!date) return '';

    const [year, month, day] = date.split('T')[0].split('-');
    return `${day}.${month}.${year}`;
  }

  formatCategory(category: string | null): string {
    if (!category) return '';

    return category
      .split(/[-&]/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  hasVotes(): boolean {
    return this.supabase.statistics().some(item => item.votes > 0);
  }
  showSurveyOverlay = false;

  openSurveyOverlay() {
    this.showSurveyOverlay = true;
  }

  closeSurveyOverlay() {
    this.showSurveyOverlay = false;
  }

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

  areAllQuestionsAnswered(): boolean {
    const questions = this.supabase.questions();
    const selected = this.selectedAnswers();

    return questions.every(
      question => selected[question.id]?.length > 0
    );
  }
}
