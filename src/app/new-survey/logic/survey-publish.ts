import { Supabase } from '../../services/supabase';

import { SurveyAnswer, SurveyQuestion } from '../models/survey.models';

const FIRST_QUESTION_INDEX = 0;
const FIRST_QUESTION_POSITION = 1;
const DISPLAY_DATE_SEPARATOR = '/';
const DATABASE_DATE_SEPARATOR = '-';
const ACTIVE_SURVEY_STATUS = 'active';

type SurveyRecord = {
  title: string;
  description: string | null;
  end_date: string | null;
  categories: string | null;
  status: string;
};

type QuestionRecord = {
  survey_id: number;
  question_text: string;
  question_type: string;
  allow_multiple_answers: boolean;
  position: number;
};

type AnswerRecord = {
  question_id: number;
  answer_text: string;
};

/** Represents a survey save failure together with a user-facing message. */
export class SurveySaveError extends Error {
  /** Creates a save error and retains the underlying cause. */
  constructor(
    readonly userMessage: string,
    cause: unknown
  ) {
    super(userMessage, { cause });
    this.name = 'SurveySaveError';
  }
}

/** Saves the survey, its questions, and their answers, then returns its ID. */
export async function saveSurvey(
  supabase: Supabase,
  title: string,
  description: string,
  endDate: string,
  category: string,
  questions: SurveyQuestion[]
): Promise<number> {
  const surveyId = await insertSurvey(supabase, title, description, endDate, category);
  await insertQuestions(supabase, surveyId, questions);
  return surveyId;
}

/** Inserts the survey's questions and answers in their display order. */
async function insertQuestions(
  supabase: Supabase,
  surveyId: number,
  questions: SurveyQuestion[]
): Promise<void> {
  for (let index = FIRST_QUESTION_INDEX; index < questions.length; index++) {
    await insertQuestionWithAnswers(
      supabase,
      surveyId,
      questions[index],
      index + FIRST_QUESTION_POSITION
    );
  }
}

/** Saves one question and then saves the answers that belong to it. */
async function insertQuestionWithAnswers(
  supabase: Supabase,
  surveyId: number,
  question: SurveyQuestion,
  position: number
): Promise<void> {
  const questionId = await insertQuestion(supabase, surveyId, question, position);
  await insertAnswers(supabase, questionId, question.answers);
}

/** Inserts the survey record and returns its generated ID. */
async function insertSurvey(
  supabase: Supabase,
  title: string,
  description: string,
  endDate: string,
  category: string
): Promise<number> {
  const { data: survey, error } = await supabase.supabase
    .from('surveys')
    .insert(buildSurveyRecord(title, description, endDate, category))
    .select('id')
    .single();
  if (error) throw new SurveySaveError('Error saving survey.', error);
  return survey.id;
}

/** Maps survey form values to the database survey columns. */
function buildSurveyRecord(
  title: string,
  description: string,
  endDate: string,
  category: string
): SurveyRecord {
  return {
    title: title.trim(),
    description: description.trim() || null,
    end_date: toDatabaseDate(endDate),
    categories: category || null,
    status: ACTIVE_SURVEY_STATUS,
  };
}

/** Converts the displayed date to the database date format. */
function toDatabaseDate(endDate: string): string | null {
  return endDate
    ? endDate.split(DISPLAY_DATE_SEPARATOR).reverse().join(DATABASE_DATE_SEPARATOR)
    : null;
}

/** Inserts one question and returns its generated ID. */
async function insertQuestion(
  supabase: Supabase,
  surveyId: number,
  question: SurveyQuestion,
  position: number
): Promise<number> {
  const { data: savedQuestion, error } = await supabase.supabase
    .from('questions')
    .insert(buildQuestionRecord(surveyId, question, position))
    .select('id')
    .single();
  if (error) throw new SurveySaveError('Error saving question.', error);
  return savedQuestion.id;
}

/** Maps a question and its survey position to database columns. */
function buildQuestionRecord(
  surveyId: number,
  question: SurveyQuestion,
  position: number
): QuestionRecord {
  return {
    survey_id: surveyId,
    question_text: question.text.trim(),
    question_type: question.allowMultipleAnswers ? 'multiple_choice' : 'single_choice',
    allow_multiple_answers: question.allowMultipleAnswers,
    position,
  };
}

/** Inserts all answers belonging to one question. */
async function insertAnswers(
  supabase: Supabase,
  questionId: number,
  answers: SurveyAnswer[]
): Promise<void> {
  const { error } = await supabase.supabase
    .from('answers')
    .insert(buildAnswerRecords(questionId, answers));
  if (error) throw new SurveySaveError('Error saving answers.', error);
}

/** Maps answer values to database columns for their question. */
function buildAnswerRecords(questionId: number, answers: SurveyAnswer[]): AnswerRecord[] {
  return answers.map(answer => ({
    question_id: questionId,
    answer_text: answer.text.trim(),
  }));
}
