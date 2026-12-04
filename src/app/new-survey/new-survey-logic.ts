
import { WritableSignal } from '@angular/core';
import { SurveyQuestion } from './survey.models';

export function updateSurveyTitle(
    event: Event, surveyTitle: WritableSignal<string>,
    surveyTitleError: WritableSignal<boolean>) {

    const input = event.target as HTMLInputElement;
    const filteredTitle = input.value.replace(/[^\p{L}\s]/gu, '');

    input.value = filteredTitle;
    surveyTitle.set(filteredTitle);

    surveyTitleError.set(false);
}

export function addAnswer(questions: WritableSignal<SurveyQuestion[]>,
    questionId: number,
    nextAnswerId: { value: number },
    updateAnswerScrollbar: (id: number) => void) {
    questions.update(questions =>
        questions.map(question =>
            question.id === questionId
                ? {
                    ...question,
                    answers: question.answers.length < 6
                        ? [
                            ...question.answers,
                            { id: nextAnswerId.value++, text: '' },
                        ]
                        : question.answers,
                }
                : question
        )
    );
    requestAnimationFrame(() => {
        updateAnswerScrollbar(questionId);
    });
}

export function addQuestion(questions: WritableSignal<SurveyQuestion[]>,
    nextQuestionId: { value: number },
    nextAnswerId: { value: number },
    scrollToNewQuestion: () => void) {
    questions.update(questions => [
        ...questions,
        {
            id: nextQuestionId.value++,
            text: '',
            allowMultipleAnswers: false,
            answers: [
                { id: nextAnswerId.value++, text: '' },
                { id: nextAnswerId.value++, text: '' },
            ],
        },
    ]);
    scrollToNewQuestion();
}

export function updateQuestion(
    questions: WritableSignal<SurveyQuestion[]>,
    questionId: number,
    text: string) {
    questions.update(questions =>
        questions.map(question =>
            question.id === questionId
                ? { ...question, text }
                : question
        )
    );
}
export function updateAnswer( questions: WritableSignal<SurveyQuestion[]>, questionId: number, answerId: number, text: string) {
    questions.update(questions =>
        questions.map(question =>
            question.id === questionId
                ? {
                    ...question,
                    answers: question.answers.map(answer =>
                        answer.id === answerId
                            ? { ...answer, text }
                            : answer
                    ),
                }
                : question
        )
    );
}

export function updateMultipleAnswers(  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  checked: boolean) {
    questions.update(questions =>
        questions.map(question =>
            question.id === questionId
                ? { ...question, allowMultipleAnswers: checked }
                : question
        )
    );
}

export function deleteQuestion(  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number,
  index: number): void {
    questions.update((questions) => {
        if (index === 0) {
            return questions;
        }

        return questions.filter(
            (question) => question.id !== questionId
        );
    });
}

export function clearQuestion(  questions: WritableSignal<SurveyQuestion[]>,
  questionId: number){
    questions.update(questions =>
        questions.map(question =>
            question.id === questionId
                ? {
                    ...question,
                    text: '',
                    answers: question.answers.map(answer => ({
                        ...answer,
                        text: '',
                    })),
                }
                : question
        )
    );
}



