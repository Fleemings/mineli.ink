import {
  getApproximateSizeLabelKey,
  getStepTitleKey
} from './booking-form.utils';

describe('getApproximateSizeLabelKey', () => {
  it('maps every approximate size value to its translation key', () => {
    expect(getApproximateSizeLabelKey('1-3')).toBe(
      'booking.form.options.approximateSize.oneToThree'
    );
    expect(getApproximateSizeLabelKey('4-6')).toBe(
      'booking.form.options.approximateSize.fourToSix'
    );
    expect(getApproximateSizeLabelKey('7-10')).toBe(
      'booking.form.options.approximateSize.sevenToTen'
    );
    expect(getApproximateSizeLabelKey('11-15')).toBe(
      'booking.form.options.approximateSize.elevenToFifteen'
    );
    expect(getApproximateSizeLabelKey('15+')).toBe(
      'booking.form.options.approximateSize.fifteenPlus'
    );
    expect(getApproximateSizeLabelKey('unsure')).toBe('booking.form.options.unsure');
  });
});

describe('getStepTitleKey', () => {
  it('returns the about-you title for step 1', () => {
    expect(getStepTitleKey(1)).toBe('booking.form.sections.aboutYou');
  });

  it('returns the details title for step 2', () => {
    expect(getStepTitleKey(2)).toBe('booking.form.sections.details');
  });

  it('returns the availability title for step 3', () => {
    expect(getStepTitleKey(3)).toBe('booking.form.sections.availability');
  });

  it('falls back to the availability title for any other step', () => {
    expect(getStepTitleKey(4)).toBe('booking.form.sections.availability');
    expect(getStepTitleKey(99)).toBe('booking.form.sections.availability');
  });
});
