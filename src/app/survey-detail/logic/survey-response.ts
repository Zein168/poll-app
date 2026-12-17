import { type Supabase } from '../../services/supabase';
import {
  createResponseData,
  type QuestionReference,
  type SelectedAnswers,
} from '../utils/survey-detail.utils';

/**
 * Checks that the survey is open and every question has an answer.
 * @param {() => boolean} isSurveyClosed - Callback that checks whether the survey is closed.
 * @param {() => boolean} areAllQuestionsAnswered - Callback that checks whether every question has an answer.
 * @param {() => void} showIncompleteAnswers - Callback that displays the incomplete-answers notice.
 * @returns {boolean} Whether response submission is currently allowed.
 */
export function canSubmitResponses(
  isSurveyClosed: () => boolean,
  areAllQuestionsAnswered: () => boolean,
  showIncompleteAnswers: () => void
): boolean {
  if (isSurveyClosed()) {
    alert('This survey has already ended.');
    return false;
  }
  const allQuestionsAnswered = areAllQuestionsAnswered();
  if (!allQuestionsAnswered) showIncompleteAnswers();
  return allQuestionsAnswered;
}

/**
 * Inserts selected responses and reports whether the insert succeeded.
 * @param {Supabase} supabase - Service used to insert the response rows.
 * @param {SurveyQuestion[]} questions - Questions associated with the selected answers.
 * @param {SelectedAnswers} selectedAnswers - Selected answer IDs indexed by question ID.
 * @returns {Promise<boolean>} Promise resolving to whether the response insert succeeded.
 */
export async function insertResponses(
  supabase: Supabase,
  questions: QuestionReference[],
  selectedAnswers: SelectedAnswers
): Promise<boolean> {
  const responseData = createResponseData(questions, selectedAnswers);
  const { error } = await supabase.supabase
    .from('responses')
    .insert(responseData);
  return error ? handleResponseError(error) : true;
}

/**
 * Logs a response insert failure and informs the user.
 * @param {unknown} error - Error returned by the response insert.
 * @returns {false} Always returns false to signal that the insert failed.
 */
function handleResponseError(error: unknown): false {
  console.error('Response error:', error);
  alert('Error submitting your answers.');
  return false;
}
