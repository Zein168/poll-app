import { WritableSignal } from '@angular/core';
import { SurveyAnswer, SurveyQuestion } from './survey.models';

type IdCounter = { value: number };

export function sanitizeSurveyTitle(value: string): string {
  return value.replace(/[^\p{L}\s]/gu, '');
}

export function addAnswer(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  nextAnswerId: IdCounter
): void {
  questions.update(current => current.map(question =>
    question.id === questionId ? appendAnswer(question, nextAnswerId) : question
  ));
}

function appendAnswer(question: SurveyQuestion, nextAnswerId: IdCounter): SurveyQuestion {
  if (question.answers.length >= 6) return question;
  return { ...question, answers: [...question.answers, createAnswer(nextAnswerId)] };
}

function createAnswer(nextAnswerId: IdCounter): SurveyAnswer {
  return { id: nextAnswerId.value++, text: '' };
}

export function addQuestion(
  questions: WritableSignal<SurveyQuestion[]>,
  nextQuestionId: IdCounter,
  nextAnswerId: IdCounter
): void {
  questions.update(current => [...current, createQuestion(nextQuestionId, nextAnswerId)]);
}

function createQuestion(
  nextQuestionId: IdCounter,
  nextAnswerId: IdCounter
): SurveyQuestion {
  return {
    id: nextQuestionId.value++,
    text: '',
    allowMultipleAnswers: false,
    answers: [createAnswer(nextAnswerId), createAnswer(nextAnswerId)],
  };
}

export function updateQuestion(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  text: string
): void {
  questions.update(current => current.map(question =>
    question.id === questionId ? { ...question, text } : question
  ));
}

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

function updateQuestionAnswer(
  question: SurveyQuestion,
  questionId: number,
  answerId: number,
  text: string
): SurveyQuestion {
  if (question.id !== questionId) return question;
  return { ...question, answers: question.answers.map(answer => updateAnswerText(answer, answerId, text)) };
}

function updateAnswerText(answer: SurveyAnswer, answerId: number, text: string): SurveyAnswer {
  return answer.id === answerId ? { ...answer, text } : answer;
}

export function updateMultipleAnswers(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  checked: boolean
): void {
  questions.update(current => current.map(question =>
    question.id === questionId ? { ...question, allowMultipleAnswers: checked } : question
  ));
}

export function deleteQuestion(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  index: number
): void {
  questions.update(current => index === 0
    ? current
    : current.filter(question => question.id !== questionId)
  );
}

export function clearQuestion(
  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number
): void {
  questions.update(current => current.map(question => clearQuestionContent(question, questionId)));
}

function clearQuestionContent(question: SurveyQuestion, questionId: number): SurveyQuestion {
  if (question.id !== questionId) return question;
  return { ...question, text: '', answers: question.answers.map(clearAnswer) };
}

function clearAnswer(answer: SurveyAnswer): SurveyAnswer {
  return { ...answer, text: '' };
}
