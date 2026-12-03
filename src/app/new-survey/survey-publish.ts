
import { Supabase } from '../services/supabase';
import { SurveyQuestion } from './survey.models';

export async function saveSurvey(
  supabase: Supabase,
  title: string,
  description: string,
  endDate: string,
  category: string,
  questions: SurveyQuestion[]
): Promise<number | null> {

  const { data: survey, error: surveyError } = await supabase.supabase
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

  if (surveyError) {
    console.error('Survey error:', surveyError);
    alert('Error saving survey.');
    return null;
  }

  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];

    const { data: savedQuestion, error: questionError } =
      await supabase.supabase
        .from('questions')
        .insert({
          survey_id: survey.id,
          question_text: question.text.trim(),
          question_type: question.allowMultipleAnswers
            ? 'multiple_choice'
            : 'single_choice',
          allow_multiple_answers: question.allowMultipleAnswers,
          position: i + 1,
        })
        .select('id')
        .single();

    if (questionError) {
      console.error('Question error:', questionError);
      alert('Error saving question.');
      return null;
    }

    const answerData = question.answers.map(answer => ({
      question_id: savedQuestion.id,
      answer_text: answer.text.trim(),
    }));

    const { error: answerError } = await supabase.supabase
      .from('answers')
      .insert(answerData);

    if (answerError) {
      console.error('Answer error:', answerError);
      alert('Error saving answers.');
      return null;
    }
  }

  return survey.id;
}
