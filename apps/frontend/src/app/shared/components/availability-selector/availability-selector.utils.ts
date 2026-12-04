import {
  AvailabilityDayPeriodValue,
  AvailabilitySelection,
  AvailabilityValidationErrorCode,
  AvailabilityWeekdayValue
} from './availability-selector.model';

export type AvailabilityMonthOption = { value: number; labelKey: string };
export type AvailabilityWeekdayOption = { value: AvailabilityWeekdayValue; labelKey: string };
export type AvailabilityDayPeriodOption = { value: AvailabilityDayPeriodValue; labelKey: string };

export const AVAILABILITY_MONTH_OPTIONS: readonly AvailabilityMonthOption[] = [
  { value: 1, labelKey: 'booking.form.options.months.january' },
  { value: 2, labelKey: 'booking.form.options.months.february' },
  { value: 3, labelKey: 'booking.form.options.months.march' },
  { value: 4, labelKey: 'booking.form.options.months.april' },
  { value: 5, labelKey: 'booking.form.options.months.may' },
  { value: 6, labelKey: 'booking.form.options.months.june' },
  { value: 7, labelKey: 'booking.form.options.months.july' },
  { value: 8, labelKey: 'booking.form.options.months.august' },
  { value: 9, labelKey: 'booking.form.options.months.september' },
  { value: 10, labelKey: 'booking.form.options.months.october' },
  { value: 11, labelKey: 'booking.form.options.months.november' },
  { value: 12, labelKey: 'booking.form.options.months.december' }
];

export const ALLOWED_AVAILABILITY_WEEKDAYS: readonly AvailabilityWeekdayValue[] = [2, 3, 5, 6];

export const AVAILABILITY_WEEKDAY_OPTIONS: readonly AvailabilityWeekdayOption[] = [
  { value: 2, labelKey: 'booking.form.options.weekdays.tuesday' },
  { value: 3, labelKey: 'booking.form.options.weekdays.wednesday' },
  { value: 5, labelKey: 'booking.form.options.weekdays.friday' },
  { value: 6, labelKey: 'booking.form.options.weekdays.saturday' }
];

export const AVAILABILITY_DAY_PERIOD_OPTIONS: readonly AvailabilityDayPeriodOption[] = [
  { value: 'morning', labelKey: 'booking.form.options.dayPeriods.morning' },
  { value: 'afternoon', labelKey: 'booking.form.options.dayPeriods.afternoon' }
];

export function isMonthSelectableForYear(year: number, month: number, today: Date): boolean {
  const currentYear = today.getFullYear();
  if (year !== currentYear) {
    return true;
  }

  return month >= today.getMonth() + 1;
}

export function hasRemainingDateForMonthWeekday(
  year: number,
  month: number,
  weekday: AvailabilityWeekdayValue,
  today: Date
): boolean {
  const daysInMonth = new Date(year, month, 0).getDate();
  for (let day = 1; day <= daysInMonth; day++) {
    const candidate = new Date(year, month - 1, day);
    if (
      candidate.getFullYear() === year &&
      candidate.getMonth() + 1 === month &&
      candidate.getDay() === weekday &&
      isFutureOrToday(candidate, today)
    ) {
      return true;
    }
  }
  return false;
}

export function hasRemainingDateForAvailability(
  year: number,
  months: readonly number[],
  weekdays: readonly AvailabilityWeekdayValue[],
  today: Date
): boolean {
  for (const month of months) {
    if (!isMonthSelectableForYear(year, month, today)) {
      continue;
    }

    for (const weekday of weekdays) {
      if (hasRemainingDateForMonthWeekday(year, month, weekday, today)) {
        return true;
      }
    }
  }

  return false;
}

function isFutureOrToday(candidate: Date, today: Date): boolean {
  const candidateDate = new Date(
    candidate.getFullYear(),
    candidate.getMonth(),
    candidate.getDate()
  );
  const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return candidateDate.getTime() >= todayDate.getTime();
}

export function inferAvailabilityYear(
  months: readonly number[],
  weekdays: readonly AvailabilityWeekdayValue[],
  today: Date,
  yearsAhead = 2
): number {
  const yearCandidates = Array.from(
    { length: yearsAhead + 1 },
    (_, index) => today.getFullYear() + index
  );

  for (const year of yearCandidates) {
    if (hasRemainingDateForAvailability(year, months, weekdays, today)) {
      return year;
    }
  }

  return today.getFullYear();
}

export function getAvailabilityValidationErrorCode(
  selection: AvailabilitySelection,
  today: Date
): AvailabilityValidationErrorCode | null {
  if (selection.availabilityMonths.length === 0) {
    return 'monthsRequired';
  }
  if (selection.availabilityWeekdays.length === 0) {
    return 'weekdaysRequired';
  }
  if (selection.availabilityDayPeriods.length === 0) {
    return 'dayPeriodsRequired';
  }

  const inferredYear = inferAvailabilityYear(
    selection.availabilityMonths,
    selection.availabilityWeekdays,
    today
  );
  const hasAnyValidDate = selection.availabilityMonths.some((month) =>
    selection.availabilityWeekdays.some((weekday) =>
      hasRemainingDateForMonthWeekday(inferredYear, month, weekday, today)
    )
  );
  return hasAnyValidDate ? null : 'noFutureDates';
}
