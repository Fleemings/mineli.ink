import {
  AvailabilityDayPeriodValue,
  AvailabilityWeekdayValue
} from '../../shared/components/availability-selector/availability-selector.model';

export type ApproximateSizeValue = '1-3' | '4-6' | '7-10' | '11-15' | '15+' | 'unsure';
export type BookingWeekdayValue = AvailabilityWeekdayValue;
export type BookingDayPeriodValue = AvailabilityDayPeriodValue;

/**
 * Fixed set of selectable approximate-size values. Previously fetched from a backend
 * "form options" endpoint; now owned entirely by the frontend since the display
 * labels already live in the i18n catalogue (`booking.form.options.approximateSize.*`)
 * and the backend treats `approximateSize` as a free-form string (see the backend's
 * `booking.contract.ts` — it no longer validates against, or exposes, a fixed enum).
 */
export const APPROXIMATE_SIZE_OPTIONS: readonly ApproximateSizeValue[] = [
  '1-3',
  '4-6',
  '7-10',
  '11-15',
  '15+',
  'unsure'
];

export type BookingFormModel = {
  name: string;
  email: string;
  placement: string;
  approximateSize: ApproximateSizeValue | '';
  likedWorkReason: string;
  availabilityYear: number;
  availabilityMonths: number[];
  availabilityWeekdays: BookingWeekdayValue[];
  availabilityDayPeriods: BookingDayPeriodValue[];
};

/**
 * Wire-level payload sent to the backend: the reactive form's fields plus the files
 * selected via the two `app-file-upload` controls. There's no separate DTO-shaping
 * step here — `BookingService.submit()` builds the `multipart/form-data` request
 * directly from these fields, since the backend now accepts (and forwards as real
 * email attachments) the actual uploaded files rather than just their names.
 */
export type BookingSubmitPayload = BookingFormModel & {
  referenceImages: File[];
  placementPhoto: File[];
};

export const MIN_REFERENCE_IMAGES = 1;
export const MAX_REFERENCE_IMAGES = 5;
