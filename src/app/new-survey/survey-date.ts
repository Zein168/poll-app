export function formatDate(
  event: Event,
  endDateDisplay: (value: string) => void,
  endDate: (value: string) => void,
  endDateError: (value: boolean) => void
): void {
  const input = event.target as HTMLInputElement;

  let value = input.value.replace(/\D/g, '').slice(0, 8);

  if (value.length >= 2) {
    const day = Number(value.slice(0, 2));

    if (day > 31) {
      value = '31' + value.slice(2);
    }
  }

  if (value.length >= 4) {
    const month = Number(value.slice(2, 4));

    if (month > 12) {
      value = value.slice(0, 2) + '12' + value.slice(4);
    }
  }

  if (value.length > 2) {
    value = value.slice(0, 2) + '/' + value.slice(2);
  }

  if (value.length > 5) {
    value = value.slice(0, 5) + '/' + value.slice(5);
  }

  input.value = value;

  endDateDisplay(value);
  endDate(value);
  endDateError(false);
}

export function isEndDateValid(value: string): boolean {
  if (!value) {
    return true;
  }

  return (
    hasValidDateFormat(value) &&
    isRealDate(value) &&
    isTodayOrFuture(value)
  );
}

export function getDateParts(value: string) {
  const [day, month, year] = value.split('/').map(Number);

  return { day, month, year };
}

export function hasValidDateFormat(value: string): boolean {
  return /^\d{2}\/\d{2}\/\d{4}$/.test(value);
}

export function isRealDate(value: string): boolean {
  const { day, month, year } = getDateParts(value);

  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function isTodayOrFuture(value: string): boolean {
  const { day, month, year } = getDateParts(value);

  const selectedDate = new Date(year, month - 1, day);
  const today = new Date();

  today.setHours(0, 0, 0, 0);

  return selectedDate >= today;
}

