const MAX_DATE_INPUT_DIGITS = 8;
const DATE_PART_LENGTH = 2;
const MONTH_END_INDEX = 4;
const FORMATTED_MONTH_END_INDEX = 5;
const MAX_DAY = 31;
const MAX_MONTH = 12;
const MONTH_INDEX_OFFSET = 1;
const MIDNIGHT = 0;
const DATE_SEPARATOR = '/';
const DATE_FORMAT_PATTERN = /^\d{2}\/\d{2}\/\d{4}$/;

type DateParts = {
  day: number;
  month: number;
  year: number;
};

/** Formats numeric date input as DD/MM/YYYY and clamps day and month ranges. */
export function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, MAX_DATE_INPUT_DIGITS);
  return addDateSeparators(clampMonth(clampDay(digits)));
}

/** Clamps the entered day to the largest supported day value. */
function clampDay(value: string): string {
  if (value.length < DATE_PART_LENGTH) return value;
  const day = Number(value.slice(0, DATE_PART_LENGTH));
  return day > MAX_DAY ? `${MAX_DAY}${value.slice(DATE_PART_LENGTH)}` : value;
}

/** Clamps the entered month to the largest supported month value. */
function clampMonth(value: string): string {
  if (value.length < MONTH_END_INDEX) return value;
  const month = Number(value.slice(DATE_PART_LENGTH, MONTH_END_INDEX));
  return month > MAX_MONTH
    ? `${value.slice(0, DATE_PART_LENGTH)}${MAX_MONTH}${value.slice(MONTH_END_INDEX)}`
    : value;
}

/** Inserts separators between day, month, and year digits. */
function addDateSeparators(value: string): string {
  if (value.length <= DATE_PART_LENGTH) return value;
  const dayAndMonth = `${value.slice(0, DATE_PART_LENGTH)}${DATE_SEPARATOR}${value.slice(DATE_PART_LENGTH)}`;
  if (dayAndMonth.length <= FORMATTED_MONTH_END_INDEX) return dayAndMonth;
  return `${dayAndMonth.slice(0, FORMATTED_MONTH_END_INDEX)}${DATE_SEPARATOR}${dayAndMonth.slice(FORMATTED_MONTH_END_INDEX)}`;
}

/** Accepts an empty end date or a real date that is today or later. */
export function isEndDateValid(value: string): boolean {
  return value === '' || (
    hasValidDateFormat(value) && isRealDate(value) && isTodayOrFuture(value)
  );
}

/** Parses a DD/MM/YYYY string into numeric day, month, and year parts. */
export function getDateParts(value: string): DateParts {
  const [day, month, year] = value.split(DATE_SEPARATOR).map(Number);
  return { day, month, year };
}

/** Checks whether a date matches the DD/MM/YYYY format. */
export function hasValidDateFormat(value: string): boolean {
  return DATE_FORMAT_PATTERN.test(value);
}

/** Checks whether the parsed date exists on the calendar. */
export function isRealDate(value: string): boolean {
  const { day, month, year } = getDateParts(value);
  const date = new Date(year, month - MONTH_INDEX_OFFSET, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - MONTH_INDEX_OFFSET &&
    date.getDate() === day;
}

/** Checks whether a date is today or later, ignoring the current time. */
export function isTodayOrFuture(value: string): boolean {
  const { day, month, year } = getDateParts(value);
  const selectedDate = new Date(year, month - MONTH_INDEX_OFFSET, day);
  const today = new Date();
  today.setHours(MIDNIGHT, MIDNIGHT, MIDNIGHT, MIDNIGHT);
  return selectedDate >= today;
}

