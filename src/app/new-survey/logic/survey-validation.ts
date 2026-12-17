import { SurveyQuestion } from '../models/survey.models';

const MINIMUM_ANSWER_COUNT = 2;

/**
 * Requires at least one letter; numbers, whitespace, and punctuation alone are empty.
 * @param {string} value - Text value to check.
 * @returns {boolean} Whether the value contains at least one letter.
 */
function hasMeaningfulText(value: string): boolean {
  return /\p{L}/u.test(value);
}

/**
 * Validates the survey title and question answers, updating their error states.
 * @param {string} surveyTitle - Survey title to validate.
 * @param {SurveyQuestion[]} questions - Survey questions and answers to validate.
 * @param {(value: boolean) => void} surveyTitleError - Setter for the title error state.
 * @param {(value: number[]) => void} questionErrors - Setter for invalid question IDs.
 * @param {(value: number[]) => void} answerErrors - Setter for invalid answer IDs.
 * @returns {boolean} Whether the title, questions, and answers are all valid.
 */
export function validateSurvey(
  surveyTitle: string,
  questions: SurveyQuestion[],
  surveyTitleError: (value: boolean) => void,
  questionErrors: (value: number[]) => void,
  answerErrors: (value: number[]) => void
): boolean {
  const isTitleValid = validateSurveyTitle(surveyTitle, surveyTitleError);
  const areQuestionsValid = validateQuestions(questions, questionErrors, answerErrors);
  return isTitleValid && areQuestionsValid;
}

/**
 * Checks that the survey title contains non-whitespace text.
 * @param {string} surveyTitle - Survey title to validate.
 * @param {(value: boolean) => void} surveyTitleError - Setter for the title error state.
 * @returns {boolean} Whether the title contains at least one letter.
 */
export function validateSurveyTitle(
  surveyTitle: string,
  surveyTitleError: (value: boolean) => void
): boolean {
  const isValid = hasMeaningfulText(surveyTitle);

  surveyTitleError(!isValid);

  return isValid;
}

/**
 * Collects invalid question and answer IDs and updates their error states.
 * @param {SurveyQuestion[]} questions - Questions and answers to validate.
 * @param {(value: number[]) => void} questionErrors - Setter for invalid question IDs.
 * @param {(value: number[]) => void} answerErrors - Setter for invalid answer IDs.
 * @returns {boolean} Whether every question and answer is valid.
 */
export function validateQuestions(
  questions: SurveyQuestion[],
  questionErrors: (value: number[]) => void,
  answerErrors: (value: number[]) => void
): boolean {
  const invalidQuestions = collectInvalidQuestionIds(questions);
  const invalidAnswers = collectInvalidAnswerIds(questions);
  questionErrors(invalidQuestions);
  answerErrors(invalidAnswers);
  return invalidQuestions.length === 0 && invalidAnswers.length === 0;
}

/**
 * Returns IDs of questions missing text or the minimum answer count.
 * @param {SurveyQuestion[]} questions - Questions to check.
 * @returns {number[]} IDs for each failed question check.
 */
function collectInvalidQuestionIds(questions: SurveyQuestion[]): number[] {
  return questions.flatMap(question => {
    const invalidIds: number[] = [];
    if (!hasMeaningfulText(question.text)) invalidIds.push(question.id);
    if (question.answers.length < MINIMUM_ANSWER_COUNT) invalidIds.push(question.id);
    return invalidIds;
  });
}

/**
 * Returns IDs of answers whose text is empty or whitespace.
 * @param {SurveyQuestion[]} questions - Questions whose answers should be checked.
 * @returns {number[]} IDs of answers with no meaningful text.
 */
function collectInvalidAnswerIds(questions: SurveyQuestion[]): number[] {
  return questions.flatMap(question =>
    question.answers
      .filter(answer => !hasMeaningfulText(answer.text))
      .map(answer => answer.id)
  );
}
