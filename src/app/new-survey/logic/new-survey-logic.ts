import { WritableSignal } from '@angular/core';

import { SurveyAnswer, SurveyQuestion } from '../models/survey.models';

type IdCounter = { value: number };

const MAX_ANSWER_COUNT = 6;
const INITIAL_ANSWER_COUNT = 2;
const FIRST_QUESTION_INDEX = 0;
const FIRST_OPTIONAL_ANSWER_INDEX = 2;

/** Removes characters that are not letters or whitespace from a survey title. */
export function sanitizeSurveyTitle(value: string): string {
  return value.replace(/[^\p{L}\s]/gu, '');
}

/** Adds a blank answer to the selected question if it is below the limit. */
export function addAnswer(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  nextAnswerId: IdCounter
): void {
  questions.update(current => current.map(question =>
    question.id === questionId ? appendAnswer(question, nextAnswerId) : question
  ));
}

/** Returns the question with a new answer when the answer limit allows it. */
function appendAnswer(question: SurveyQuestion, nextAnswerId: IdCounter): SurveyQuestion {
  if (question.answers.length >= MAX_ANSWER_COUNT) return question;
  return { ...question, answers: [...question.answers, createAnswer(nextAnswerId)] };
}

/** Creates a blank answer and advances the answer ID counter. */
function createAnswer(nextAnswerId: IdCounter): SurveyAnswer {
  return { id: nextAnswerId.value++, text: '' };
}

/** Appends a blank question with the required initial answers to the form. */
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

/** Creates a blank question and assigns IDs to it and its initial answers. */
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

/** Replaces the text of the question with the given ID. */
export function updateQuestion(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  text: string
): void {
  questions.update(current => current.map(question =>
    question.id === questionId ? { ...question, text } : question
  ));
}

/** Replaces the text of the answer in the specified question. */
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

/** Clears an answer's text or removes it when an empty answer after B is clicked. */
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

/** Checks whether an empty answer after A and B should be removed. */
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

/** Removes one answer or clears its text according to the requested action. */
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

/** Updates an answer only when the question ID matches. */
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

/** Returns the answer with updated text when its ID matches. */
function updateAnswerText(
  answer: SurveyAnswer,
  answerId: number,
  text: string
): SurveyAnswer {
  return answer.id === answerId ? { ...answer, text } : answer;
}

/** Sets whether the selected question allows multiple answers. */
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

/** Deletes the selected question unless it is the required first question. */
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

/** Clears the selected question text and all answer texts. */
export function clearQuestion(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number
): void {
  questions.update(current => current.map(question => clearQuestionContent(question, questionId)));
}

/** Clears question content only when the question ID matches. */
function clearQuestionContent(
  question: SurveyQuestion,
  questionId: number
): SurveyQuestion {
  if (question.id !== questionId) return question;
  return { ...question, text: '', answers: question.answers.map(clearAnswer) };
}

/** Returns an answer with its text cleared. */
function clearAnswer(answer: SurveyAnswer): SurveyAnswer {
  return { ...answer, text: '' };
}
