import { clampSlideIndex } from './carousel.utils';

describe('clampSlideIndex', () => {
  it('returns zero when there are no slides', () => {
    expect(clampSlideIndex(3, 0)).toBe(0);
  });

  it('keeps an index within the available slides', () => {
    expect(clampSlideIndex(1, 3)).toBe(1);
  });

  it('clamps indexes below and above the available range', () => {
    expect(clampSlideIndex(-1, 3)).toBe(0);
    expect(clampSlideIndex(3, 3)).toBe(2);
  });
});
