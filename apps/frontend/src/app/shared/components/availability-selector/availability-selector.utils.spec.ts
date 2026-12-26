import {
  ALLOWED_AVAILABILITY_WEEKDAYS,
  AVAILABILITY_DAY_PERIOD_OPTIONS,
  AVAILABILITY_MONTH_OPTIONS,
  AVAILABILITY_WEEKDAY_OPTIONS,
  getAvailabilityValidationErrorCode,
  hasRemainingDateForAvailability,
  hasRemainingDateForMonthWeekday,
  isMonthSelectableForYear
} from './availability-selector.utils';

describe('availability selector helpers', () => {
  const today = new Date('2026-01-10T12:00:00Z');

  it('exposes fixed month, weekday, and day-period options', () => {
    expect(AVAILABILITY_MONTH_OPTIONS).toHaveLength(12);
    expect(AVAILABILITY_WEEKDAY_OPTIONS.map((option) => option.value)).toEqual([2, 3, 5, 6]);
    expect(AVAILABILITY_DAY_PERIOD_OPTIONS.map((option) => option.value)).toEqual([
      'morning',
      'afternoon'
    ]);
    expect(ALLOWED_AVAILABILITY_WEEKDAYS).toEqual([2, 3, 5, 6]);
  });

  it('blocks past months when current year is selected', () => {
    expect(isMonthSelectableForYear(2026, 1, today)).toBe(true);
    expect(isMonthSelectableForYear(2026, 2, today)).toBe(true);
    expect(isMonthSelectableForYear(2026, 0, today)).toBe(false);
  });

  it('rejects future years', () => {
    expect(isMonthSelectableForYear(2027, 1, today)).toBe(false);
  });

  it('detects whether a month still has a specific weekday available', () => {
    expect(hasRemainingDateForMonthWeekday(2026, 1, 2, today)).toBe(true);
    expect(hasRemainingDateForMonthWeekday(2026, 1, 2, new Date('2026-01-31T12:00:00Z'))).toBe(
      false
    );
  });

  it('detects at least one valid future date for year+months+weekdays', () => {
    expect(hasRemainingDateForAvailability(2026, [1], [2], today)).toBe(true);
    expect(hasRemainingDateForAvailability(2026, [1], [2], new Date('2026-01-31T12:00:00Z'))).toBe(
      false
    );
  });

  it('excludes today and accepts leap-day tomorrow in UTC', () => {
    expect(hasRemainingDateForMonthWeekday(2028, 2, 2, new Date('2028-02-28T23:59:59Z'))).toBe(
      true
    );
    expect(hasRemainingDateForMonthWeekday(2028, 2, 2, new Date('2028-02-29T00:00:00Z'))).toBe(
      false
    );
    expect(isMonthSelectableForYear(2026, 12, new Date('2026-12-31T00:00:00Z'))).toBe(false);
  });

  it('returns required errors and then null for valid selections', () => {
    expect(
      getAvailabilityValidationErrorCode(
        {
          availabilityYear: 2026,
          availabilityMonths: [],
          availabilityWeekdays: [],
          availabilityDayPeriods: []
        },
        today
      )
    ).toBe('monthsRequired');

    expect(
      getAvailabilityValidationErrorCode(
        {
          availabilityYear: 2026,
          availabilityMonths: [1],
          availabilityWeekdays: [],
          availabilityDayPeriods: []
        },
        today
      )
    ).toBe('weekdaysRequired');

    expect(
      getAvailabilityValidationErrorCode(
        {
          availabilityYear: 2026,
          availabilityMonths: [1],
          availabilityWeekdays: [2],
          availabilityDayPeriods: []
        },
        today
      )
    ).toBe('dayPeriodsRequired');

    expect(
      getAvailabilityValidationErrorCode(
        {
          availabilityYear: 2026,
          availabilityMonths: [1],
          availabilityWeekdays: [2],
          availabilityDayPeriods: ['morning']
        },
        today
      )
    ).toBeNull();
  });
});
