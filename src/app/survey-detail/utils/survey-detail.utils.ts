import { type SurveyQuestion } from '../../new-survey/models/survey.models';

const DATE_MONTH_INDEX_OFFSET = 1;
const DATE_COMPONENT_LENGTH = 2;
const DATE_PADDING_CHARACTER = '0';
const FIRST_DATE_PART_INDEX = 0;
const ACTIVE_SURVEY_STATUS = 'active';
const NO_VOTES = 0;
const PERCENTAGE_TOTAL = 100;
const ISO_DATE_TIME_SEPARATOR = 'T';
const DATABASE_DATE_SEPARATOR = '-';
const DISPLAY_DATE_SEPARATOR = '.';
const CATEGORY_SEPARATOR_PATTERN = /[-&]/;

export type SurveyRecord = {
  id: number;
  title: string;
  description: string | null;
  end_date: string | null;
  status: string;
  created_at: string;
  categories: string | null;
};

export type ResponseInsert = {
  question_id: number;
  answer_id: number;
  participant_id: null;
};

export type QuestionReference = Pick<SurveyQuestion, 'id'>;
export type SelectedAnswers = Partial<Record<number, number[]>>;

/**
 * Reports whether a survey is inactive or its end date has passed.
 * @param {SurveyRecord | null} survey - Survey record to check, or null when none is loaded.
 * @returns {boolean} Whether the survey is closed.
 */
export function isSurveyClosed(survey: SurveyRecord | null): boolean {
  if (!survey) return false;
  return survey.status !== ACTIVE_SURVEY_STATUS || hasPastEndDate(survey.end_date);
}

/**
 * Checks whether a survey end date is earlier than the supplied current date.
 * @param {string | null} endDate - Survey end date, or null when no date is set.
 * @param {string} today - Current local date in YYYY-MM-DD format.
 * @returns {boolean} Whether the survey end date is earlier than today.
 */
export function hasPastEndDate(
  endDate: string | null,
  today: string = getTodayString()
): boolean {
  return endDate !== null && endDate.slice(0, 10) < today;
}

/**
 * Formats today's local date as YYYY-MM-DD.
 * @returns {string} Today's local date in YYYY-MM-DD format.
 */
function getTodayString(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + DATE_MONTH_INDEX_OFFSET)
    .padStart(DATE_COMPONENT_LENGTH, DATE_PADDING_CHARACTER);
  const day = String(today.getDate())
    .padStart(DATE_COMPONENT_LENGTH, DATE_PADDING_CHARACTER);
  return `${year}-${month}-${day}`;
}

/**
 * Checks whether a value has the shape of stored answer selections.
 * @param {unknown} value - Value read from local storage.
 * @returns {boolean} Whether the value is a non-empty answer-selection map.
 */
export function isSelectedAnswers(value: unknown): value is SelectedAnswers {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const storedAnswers = Object.values(value as Record<string, unknown>);
  return storedAnswers.length > NO_VOTES && storedAnswers.every(isAnswerIdList);
}

/**
 * Checks whether a value is a list of numeric answer IDs.
 * @param {unknown} value - Value to validate.
 * @returns {boolean} Whether every item in the value is a number.
 */
function isAnswerIdList(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((id: unknown) => typeof id === 'number');
}

/**
 * Updates one question's selected answer IDs.
 * @param {SelectedAnswers} selected - Current answer selections by question ID.
 * @param {number} questionId - ID of the question being updated.
 * @param {number} answerId - ID of the answer being selected or cleared.
 * @param {boolean} checked - Whether the answer is now selected.
 * @param {boolean} allowMultiple - Whether the question allows multiple answers.
 * @returns {SelectedAnswers} Updated answer selections.
 */
export function updateSelectedAnswers(
  selected: SelectedAnswers,
  questionId: number,
  answerId: number,
  checked: boolean,
  allowMultiple: boolean
): SelectedAnswers {
  const currentAnswers = selected[questionId] ?? [];
  const nextAnswers = !allowMultiple
    ? (checked ? [answerId] : [])
    : (checked ? [...currentAnswers, answerId] : currentAnswers.filter(id => id !== answerId));
  return { ...selected, [questionId]: nextAnswers };
}

/**
 * Formats a stored date as DD.MM.YYYY.
 * @param {string | null} date - Date value from the database, or null.
 * @returns {string} Formatted date, or an empty string when no date is set.
 */
export function formatSurveyDate(date: string | null): string {
  if (!date) return '';

  const [year, month, day] = date
    .split(ISO_DATE_TIME_SEPARATOR)[FIRST_DATE_PART_INDEX]
    .split(DATABASE_DATE_SEPARATOR);
  return `${day}${DISPLAY_DATE_SEPARATOR}${month}${DISPLAY_DATE_SEPARATOR}${year}`;
}

/**
 * Converts a category slug into a display label.
 * @param {string | null} category - Stored category slug, or null.
 * @returns {string} Human-readable category label, or an empty string.
 */
export function formatSurveyCategory(category: string | null): string {
  if (!category) return '';

  return category
    .split(CATEGORY_SEPARATOR_PATTERN)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Builds database response rows from the selected answers.
 * @param {QuestionReference[]} questions - Survey questions to create response rows for.
 * @param {SelectedAnswers} selected - Selected answer IDs indexed by question ID.
 * @returns {ResponseInsert[]} Rows ready to insert into the responses table.
 */
export function createResponseData(
  questions: QuestionReference[],
  selected: SelectedAnswers
): ResponseInsert[] {
  return questions.flatMap(question =>
    (selected[Number(question.id)] ?? []).map(answerId => ({
      question_id: question.id,
      answer_id: answerId,
      participant_id: null,
    }))
  );
}
