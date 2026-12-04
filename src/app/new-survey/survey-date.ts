export function formatDateInput(value: string): string {
  let formattedValue = value.replace(/\D/g, '').slice(0, 8);

  if (formattedValue.length >= 2) {
    const day = Number(formattedValue.slice(0, 2));

    if (day > 31) {
      formattedValue = '31' + formattedValue.slice(2);
    }
  }

  if (formattedValue.length >= 4) {
    const month = Number(formattedValue.slice(2, 4));

    if (month > 12) {
      formattedValue = formattedValue.slice(0, 2) + '12' + formattedValue.slice(4);
    }
  }

  if (formattedValue.length > 2) {
    formattedValue = formattedValue.slice(0, 2) + '/' + formattedValue.slice(2);
  }

  if (formattedValue.length > 5) {
    formattedValue = formattedValue.slice(0, 5) + '/' + formattedValue.slice(5);
  }

  return formattedValue;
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

