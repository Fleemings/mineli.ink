export type SectionId = 'landing' | 'flashes' | 'booking' | 'faq';

export const SECTION_IDS: ReadonlySet<SectionId> = new Set([
  'landing',
  'flashes',
  'booking',
  'faq'
]);

export function isSectionId(value: string): value is SectionId {
  return SECTION_IDS.has(value as SectionId);
}
