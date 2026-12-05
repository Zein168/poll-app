
import { SurveyQuestion } from './survey.models';

/** Validates the survey title and question answers, updating their error states. */
export function validateSurvey(
  surveyTitle: string,
  questions: SurveyQuestion[],
  surveyTitleError: (value: boolean) => void,
  questionErrors: (value: number[]) => void,
  answerErrors: (value: number[]) => void
): boolean {
  const isTitleValid = validateSurveyTitle(
    surveyTitle,
    surveyTitleError
  );

  const areQuestionsValid = validateQuestions(
    questions,
    questionErrors,
    answerErrors
  );

  return isTitleValid && areQuestionsValid;
}

/** Checks that the survey title contains non-whitespace text. */
export function validateSurveyTitle(
  surveyTitle: string,
  surveyTitleError: (value: boolean) => void
): boolean {
  const isValid = !!surveyTitle.trim();

  surveyTitleError(!isValid);

  return isValid;
}

/** Collects invalid question and answer IDs and updates their error states. */
export function validateQuestions(
  questions: SurveyQuestion[],
  questionErrors: (value: number[]) => void,
  answerErrors: (value: number[]) => void
): boolean {
  const invalidQuestions: number[] = [];
  const invalidAnswers: number[] = [];

  questions.forEach(question => {
    if (!question.text.trim()) {
      invalidQuestions.push(question.id);
    }

    if (question.answers.length < 2) {
      invalidQuestions.push(question.id);
    }

    question.answers.forEach(answer => {
      if (!answer.text.trim()) {
        invalidAnswers.push(answer.id);
      }
    });
  });

  questionErrors(invalidQuestions);
  answerErrors(invalidAnswers);

  return (
    invalidQuestions.length === 0 &&
    invalidAnswers.length === 0
  );
}
