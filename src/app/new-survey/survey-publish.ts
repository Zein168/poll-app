import { Supabase } from '../services/supabase';
import { SurveyAnswer, SurveyQuestion } from './survey.models';

export class SurveySaveError extends Error {
  constructor(
    readonly userMessage: string,
    cause: unknown
  ) {
    super(userMessage, { cause });
    this.name = 'SurveySaveError';
  }
}

export async function saveSurvey(
  supabase: Supabase,
  title: string,
  description: string,
  endDate: string,
  category: string,
  questions: SurveyQuestion[]
): Promise<number> {
  const surveyId = await insertSurvey(
    supabase,
    title,
    description,
    endDate,
    category
  );

  for (let index = 0; index < questions.length; index++) {
    const questionId = await insertQuestion(
      supabase,
      surveyId,
      questions[index],
      index + 1
    );

    await insertAnswers(
      supabase,
      questionId,
      questions[index].answers
    );
  }

  return surveyId;
}

async function insertSurvey(
  supabase: Supabase,
  title: string,
  description: string,
  endDate: string,
  category: string
): Promise<number> {
  const { data: survey, error } = await supabase.supabase
    .from('surveys')
    .insert({
      title: title.trim(),
      description: description.trim() || null,
      end_date: endDate
        ? endDate.split('/').reverse().join('-')
        : null,
      categories: category || null,
      status: 'active',
    })
    .select('id')
    .single();

  if (error) {
    throw new SurveySaveError('Error saving survey.', error);
  }

  return survey.id;
}

async function insertQuestion(
  supabase: Supabase,
  surveyId: number,
  question: SurveyQuestion,
  position: number
): Promise<number> {
  const { data: savedQuestion, error } = await supabase.supabase
    .from('questions')
    .insert({
      survey_id: surveyId,
      question_text: question.text.trim(),
      question_type: question.allowMultipleAnswers
        ? 'multiple_choice'
        : 'single_choice',
      allow_multiple_answers: question.allowMultipleAnswers,
      position,
    })
    .select('id')
    .single();

  if (error) {
    throw new SurveySaveError('Error saving question.', error);
  }

  return savedQuestion.id;
}

async function insertAnswers(
  supabase: Supabase,
  questionId: number,
  answers: SurveyAnswer[]
): Promise<void> {
  const answerData = answers.map(answer => ({
    question_id: questionId,
    answer_text: answer.text.trim(),
  }));

  const { error } = await supabase.supabase
    .from('answers')
    .insert(answerData);

  if (error) {
    throw new SurveySaveError('Error saving answers.', error);
  }
}
