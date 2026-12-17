import { SurveyQuestion } from '../models/survey.models';

const MINIMUM_ANSWER_COUNT = 2;

/** Requires at least one letter; numbers, whitespace, and punctuation alone are empty. */
function hasMeaningfulText(value: string): boolean {
  return /\p{L}/u.test(value);
}

/** Validates the survey title and question answers, updating their error states. */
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

/** Checks that the survey title contains non-whitespace text. */
export function validateSurveyTitle(
  surveyTitle: string,
  surveyTitleError: (value: boolean) => void
): boolean {
  const isValid = hasMeaningfulText(surveyTitle);

  surveyTitleError(!isValid);

  return isValid;
}

/** Collects invalid question and answer IDs and updates their error states. */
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

/** Returns IDs of questions missing text or the minimum answer count. */
function collectInvalidQuestionIds(questions: SurveyQuestion[]): number[] {
  return questions.flatMap(question => {
    const invalidIds: number[] = [];
    if (!hasMeaningfulText(question.text)) invalidIds.push(question.id);
    if (question.answers.length < MINIMUM_ANSWER_COUNT) invalidIds.push(question.id);
    return invalidIds;
  });
}

/** Returns IDs of answers whose text is empty or whitespace. */
function collectInvalidAnswerIds(questions: SurveyQuestion[]): number[] {
  return questions.flatMap(question =>
    question.answers
      .filter(answer => !hasMeaningfulText(answer.text))
      .map(answer => answer.id)
  );
}
