import { type SelectedAnswers } from './survey-detail.utils';

const NO_VOTES = 0;
const PERCENTAGE_TOTAL = 100;
const MINIMUM_SELECTED_ANSWERS = 1;

type SurveyStatistic = {
  question_id: number;
  answer_id: number;
  votes: number;
};

type QuestionReference = {
  id: number;
};

/**
 * Reports whether the survey has saved votes or pending answer selections.
 * @param {{ votes: number }[]} statistics - Saved vote counts for the survey.
 * @param {SelectedAnswers} selectedAnswers - Pending answer selections by question ID.
 * @returns {boolean} Whether any saved votes or pending selections exist.
 */
export function hasSurveyVotes(
  statistics: { votes: number }[],
  selectedAnswers: SelectedAnswers
): boolean {
  const hasSavedVotes = statistics.some(item => item.votes > NO_VOTES);
  const hasPendingAnswers = Object.values(selectedAnswers).some(
    answers => (answers?.length ?? NO_VOTES) > NO_VOTES
  );
  return hasSavedVotes || hasPendingAnswers;
}

/**
 * Returns an answer's result percentage, including its current unsaved selection.
 * @param {number} questionId - ID of the question whose result is requested.
 * @param {number} answerId - ID of the answer whose percentage is requested.
 * @param {boolean} hasSubmittedResponse - Whether the current response was already submitted.
 * @param {SelectedAnswers} selectedAnswers - Pending answer selections by question ID.
 * @param {SurveyStatistic[]} statistics - Saved vote counts for the survey.
 * @param {number} totalSavedVotes - Saved vote total for the question.
 * @returns {number} Percentage of votes for the answer, including its pending preview vote.
 */
export function getSurveyAnswerPercentage(
  questionId: number,
  answerId: number,
  hasSubmittedResponse: boolean,
  selectedAnswers: SelectedAnswers,
  statistics: SurveyStatistic[],
  totalSavedVotes: number
): number {
  const pendingAnswers = hasSubmittedResponse
    ? []
    : selectedAnswers[questionId] ?? [];
  const savedAnswerVotes = statistics.find(
    item => item.question_id === questionId && item.answer_id === answerId
  )?.votes ?? NO_VOTES;
  const totalVotes = totalSavedVotes + pendingAnswers.length;

  if (totalVotes === NO_VOTES) return NO_VOTES;

  const previewVote = Number(pendingAnswers.includes(answerId));
  return Math.round(((savedAnswerVotes + previewVote) / totalVotes) * PERCENTAGE_TOTAL);
}

/**
 * Checks that every survey question has at least one selected answer.
 * @param {QuestionReference[]} questions - Questions that require an answer.
 * @param {SelectedAnswers} selectedAnswers - Selected answer IDs indexed by question ID.
 * @returns {boolean} Whether every question has a selected answer.
 */
export function areSurveyQuestionsAnswered(
  questions: QuestionReference[],
  selectedAnswers: SelectedAnswers
): boolean {
  return questions.every(
    question =>
      (selectedAnswers[question.id]?.length ?? NO_VOTES) >= MINIMUM_SELECTED_ANSWERS
  );
}
