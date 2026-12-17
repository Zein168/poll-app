import { WritableSignal } from '@angular/core';

import { SurveyAnswer, SurveyQuestion } from '../models/survey.models';

type IdCounter = { value: number };

const MAX_ANSWER_COUNT = 6;
const INITIAL_ANSWER_COUNT = 2;
const FIRST_QUESTION_INDEX = 0;
const FIRST_OPTIONAL_ANSWER_INDEX = 2;

/**
 * Removes characters that are not letters or whitespace from a survey title.
 * @param {string} value - Survey title text to sanitize.
 * @returns {string} Title containing only letters and whitespace.
 */
export function sanitizeSurveyTitle(value: string): string {
  return value.replace(/[^\p{L}\s]/gu, '');
}

/**
 * Adds a blank answer to the selected question if it is below the limit.
 * @param {WritableSignal<SurveyQuestion[]>} questions - Mutable survey question list.
 * @param {number} questionId - ID of the question that receives the answer.
 * @param {IdCounter} nextAnswerId - Counter used to assign the new answer ID.
 * @returns {void} No value.
 */
export function addAnswer(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  nextAnswerId: IdCounter
): void {
  questions.update(current => current.map(question =>
    question.id === questionId ? appendAnswer(question, nextAnswerId) : question
  ));
}

/**
 * Returns the question with a new answer when the answer limit allows it.
 * @param {SurveyQuestion} question - Question to update.
 * @param {IdCounter} nextAnswerId - Counter used to assign the new answer ID.
 * @returns {SurveyQuestion} Updated question, or the original question at the answer limit.
 */
function appendAnswer(question: SurveyQuestion, nextAnswerId: IdCounter): SurveyQuestion {
  if (question.answers.length >= MAX_ANSWER_COUNT) return question;
  return { ...question, answers: [...question.answers, createAnswer(nextAnswerId)] };
}

/**
 * Creates a blank answer and advances the answer ID counter.
 * @param {IdCounter} nextAnswerId - Counter used to assign the answer ID.
 * @returns {SurveyAnswer} New blank answer.
 */
function createAnswer(nextAnswerId: IdCounter): SurveyAnswer {
  return { id: nextAnswerId.value++, text: '' };
}

/**
 * Appends a blank question with the required initial answers to the form.
 * @param {WritableSignal<SurveyQuestion[]>} questions - Mutable survey question list.
 * @param {IdCounter} nextQuestionId - Counter used to assign the question ID.
 * @param {IdCounter} nextAnswerId - Counter used to assign the initial answer IDs.
 * @returns {void} No value.
 */
export function addQuestion(
  questions: WritableSignal<SurveyQuestion[]>,
  nextQuestionId: IdCounter,
  nextAnswerId: IdCounter
): void {
  questions.update(current => [
    ...current,
    createQuestion(nextQuestionId, nextAnswerId),
  ]);
}

/**
 * Creates a blank question and assigns IDs to it and its initial answers.
 * @param {IdCounter} nextQuestionId - Counter used to assign the question ID.
 * @param {IdCounter} nextAnswerId - Counter used to assign the initial answer IDs.
 * @returns {SurveyQuestion} New question with two blank answers.
 */
function createQuestion(
  nextQuestionId: IdCounter,
  nextAnswerId: IdCounter
): SurveyQuestion {
  return {
    id: nextQuestionId.value++,
    text: '',
    allowMultipleAnswers: false,
    answers: Array.from(
      { length: INITIAL_ANSWER_COUNT },
      () => createAnswer(nextAnswerId)
    ),
  };
}

/**
 * Replaces the text of the question with the given ID.
 * @param {WritableSignal<SurveyQuestion[]>} questions - Mutable survey question list.
 * @param {number} questionId - ID of the question to update.
 * @param {string} text - New question text.
 * @returns {void} No value.
 */
export function updateQuestion(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  text: string
): void {
  questions.update(current => current.map(question =>
    question.id === questionId ? { ...question, text } : question
  ));
}

/**
 * Replaces the text of the answer in the specified question.
 * @param {WritableSignal<SurveyQuestion[]>} questions - Mutable survey question list.
 * @param {number} questionId - ID of the question containing the answer.
 * @param {number} answerId - ID of the answer to update.
 * @param {string} text - New answer text.
 * @returns {void} No value.
 */
export function updateAnswer(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  answerId: number,
  text: string
): void {
  questions.update(current => current.map(question =>
    updateQuestionAnswer(question, questionId, answerId, text)
  ));
}

/**
 * Clears an answer's text or removes it when an empty optional answer is clicked.
 * @param {WritableSignal<SurveyQuestion[]>} questions - Mutable survey question list.
 * @param {number} questionId - ID of the question containing the answer.
 * @param {number} answerId - ID of the answer to clear or remove.
 * @param {boolean} allowFirstAnswersToBeDeleted - Whether the first two answers may also be removed.
 * @returns {boolean} Whether the answer was removed instead of cleared.
 */
export function clearOrDeleteAnswer(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  answerId: number,
  allowFirstAnswersToBeDeleted: boolean = false
): boolean {
  const shouldDelete = shouldRemoveAnswer(
    questions,
    questionId,
    answerId,
    allowFirstAnswersToBeDeleted
  );
  questions.update(current => current.map(question =>
    question.id === questionId
      ? updateQuestionAnswers(question, answerId, shouldDelete)
      : question
  ));
  return shouldDelete;
}

/**
 * Checks whether an empty answer should be removed.
 * @param {WritableSignal<SurveyQuestion[]>} questions - Current survey question list.
 * @param {number} questionId - ID of the question containing the answer.
 * @param {number} answerId - ID of the answer to check.
 * @param {boolean} allowFirstAnswersToBeDeleted - Whether the first two answers may be removed.
 * @returns {boolean} Whether the matching answer is empty and removable.
 */
function shouldRemoveAnswer(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  answerId: number,
  allowFirstAnswersToBeDeleted: boolean
): boolean {
  return questions().some(question =>
    question.id === questionId && question.answers.some((answer, index) =>
      answer.id === answerId &&
      (allowFirstAnswersToBeDeleted || index >= FIRST_OPTIONAL_ANSWER_INDEX) &&
      !answer.text.trim()
    )
  );
}

/**
 * Removes one answer or clears its text according to the requested action.
 * @param {SurveyQuestion} question - Question containing the answer.
 * @param {number} answerId - ID of the answer to remove or clear.
 * @param {boolean} shouldDelete - Whether to remove the answer instead of clearing it.
 * @returns {SurveyQuestion} Question with its answer removed or cleared.
 */
function updateQuestionAnswers(
  question: SurveyQuestion,
  answerId: number,
  shouldDelete: boolean
): SurveyQuestion {
  const answers = shouldDelete
    ? question.answers.filter(answer => answer.id !== answerId)
    : question.answers.map(answer => updateAnswerText(answer, answerId, ''));
  return { ...question, answers };
}

/**
 * Updates an answer only when the question ID matches.
 * @param {SurveyQuestion} question - Question to inspect and update.
 * @param {number} questionId - ID of the question that should match.
 * @param {number} answerId - ID of the answer to update.
 * @param {string} text - New answer text.
 * @returns {SurveyQuestion} Updated question, or the original question if its ID does not match.
 */
function updateQuestionAnswer(
  question: SurveyQuestion,
  questionId: number,
  answerId: number,
  text: string
): SurveyQuestion {
  if (question.id !== questionId) return question;
  return {
    ...question,
    answers: question.answers.map(answer => updateAnswerText(answer, answerId, text)),
  };
}

/**
 * Returns the answer with updated text when its ID matches.
 * @param {SurveyAnswer} answer - Answer to inspect and update.
 * @param {number} answerId - ID of the answer that should match.
 * @param {string} text - New answer text.
 * @returns {SurveyAnswer} Updated answer, or the original answer if its ID does not match.
 */
function updateAnswerText(
  answer: SurveyAnswer,
  answerId: number,
  text: string
): SurveyAnswer {
  return answer.id === answerId ? { ...answer, text } : answer;
}

/**
 * Sets whether the selected question allows multiple answers.
 * @param {WritableSignal<SurveyQuestion[]>} questions - Mutable survey question list.
 * @param {number} questionId - ID of the question to update.
 * @param {boolean} checked - Whether multiple answers are allowed.
 * @returns {void} No value.
 */
export function updateMultipleAnswers(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  checked: boolean
): void {
  questions.update(current => current.map(question =>
    question.id === questionId
      ? { ...question, allowMultipleAnswers: checked }
      : question
  ));
}

/**
 * Deletes the selected question unless it is the required first question.
 * @param {WritableSignal<SurveyQuestion[]>} questions - Mutable survey question list.
 * @param {number} questionId - ID of the question to delete.
 * @param {number} index - Position of the question in the list.
 * @returns {void} No value.
 */
export function deleteQuestion(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  index: number
): void {
  questions.update(current => index === FIRST_QUESTION_INDEX
    ? current
    : current.filter(question => question.id !== questionId)
  );
}

/**
 * Clears the selected question text and all answer texts.
 * @param {WritableSignal<SurveyQuestion[]>} questions - Mutable survey question list.
 * @param {number} questionId - ID of the question to clear.
 * @returns {void} No value.
 */
export function clearQuestion(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number
): void {
  questions.update(current => current.map(question => clearQuestionContent(question, questionId)));
}

/**
 * Clears question content only when the question ID matches.
 * @param {SurveyQuestion} question - Question to inspect and clear.
 * @param {number} questionId - ID of the question that should match.
 * @returns {SurveyQuestion} Cleared question, or the original question if its ID does not match.
 */
function clearQuestionContent(
  question: SurveyQuestion,
  questionId: number
): SurveyQuestion {
  if (question.id !== questionId) return question;
  return { ...question, text: '', answers: question.answers.map(clearAnswer) };
}

/**
 * Returns an answer with its text cleared.
 * @param {SurveyAnswer} answer - Answer whose text should be cleared.
 * @returns {SurveyAnswer} Answer with empty text.
 */
function clearAnswer(answer: SurveyAnswer): SurveyAnswer {
  return { ...answer, text: '' };
}
