import { Supabase } from '../services/supabase';
import { SurveyAnswer, SurveyQuestion } from './survey.models';

export async function saveSurvey(
  supabase: Supabase,
  title: string,
  description: string,
  endDate: string,
  category: string,
  questions: SurveyQuestion[]
): Promise<number | null> {
  const surveyId = await insertSurvey(
    supabase,
    title,
    description,
    endDate,
    category
  );

  if (surveyId === null) return null;

  for (let index = 0; index < questions.length; index++) {
    const questionId = await insertQuestion(
      supabase,
      surveyId,
      questions[index],
      index + 1
    );

    if (questionId === null) return null;

    const answersSaved = await insertAnswers(
      supabase,
      questionId,
      questions[index].answers
    );

    if (!answersSaved) return null;
  }

  return surveyId;
}

async function insertSurvey(
  supabase: Supabase,
  title: string,
  description: string,
  endDate: string,
  category: string
): Promise<number | null> {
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
    console.error('Survey error:', error);
    alert('Error saving survey.');
    return null;
  }

  return survey.id;
}

async function insertQuestion(
  supabase: Supabase,
  surveyId: number,
  question: SurveyQuestion,
  position: number
): Promise<number | null> {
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
    console.error('Question error:', error);
    alert('Error saving question.');
    return null;
  }

  return savedQuestion.id;
}

async function insertAnswers(
  supabase: Supabase,
  questionId: number,
  answers: SurveyAnswer[]
): Promise<boolean> {
  const answerData = answers.map(answer => ({
    question_id: questionId,
    answer_text: answer.text.trim(),
  }));

  const { error } = await supabase.supabase
    .from('answers')
    .insert(answerData);

  if (error) {
    console.error('Answer error:', error);
    alert('Error saving answers.');
    return false;
  }

  return true;
}
