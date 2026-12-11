export function clampSlideIndex(index: number, slideCount: number): number {
  return Math.max(0, Math.min(index, slideCount - 1));
}
