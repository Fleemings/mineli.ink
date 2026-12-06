export type AvailabilityWeekdayValue = 2 | 3 | 5 | 6;
export type AvailabilityDayPeriodValue = 'morning' | 'afternoon';

export type AvailabilitySelection = {
  availabilityYear: number;
  availabilityMonths: number[];
  availabilityWeekdays: AvailabilityWeekdayValue[];
  availabilityDayPeriods: AvailabilityDayPeriodValue[];
};

export type AvailabilityDropdown = 'months' | 'weekdays' | 'dayPeriods';

export type AvailabilityValidationErrorCode =
  | 'monthsRequired'
  | 'weekdaysRequired'
  | 'dayPeriodsRequired'
  | 'noFutureDates';

export type AvailabilityFieldLabelKeys = {
  months: string;
  weekdays: string;
  dayPeriods: string;
};
