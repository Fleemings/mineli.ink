import { ApproximateSizeValue } from './booking.model';

export function getApproximateSizeLabelKey(value: ApproximateSizeValue): string {
  const mapping: Record<ApproximateSizeValue, string> = {
    '1-3': 'booking.form.options.approximateSize.oneToThree',
    '4-6': 'booking.form.options.approximateSize.fourToSix',
    '7-10': 'booking.form.options.approximateSize.sevenToTen',
    '11-15': 'booking.form.options.approximateSize.elevenToFifteen',
    '15+': 'booking.form.options.approximateSize.fifteenPlus',
    unsure: 'booking.form.options.unsure'
  };

  return mapping[value];
}

export function getStepTitleKey(step: number): string {
  switch (step) {
    case 1:
      return 'booking.form.sections.aboutYou';
    case 2:
      return 'booking.form.sections.details';
    case 3:
      return 'booking.form.sections.availability';
    default:
      return 'booking.form.sections.availability';
  }
}
