export type FileUploadErrorCode = 'required' | 'max' | 'invalidFiles';

/** Reasonable default caps for reference/placement image uploads across the app. */
export const DEFAULT_MAX_FILE_SIZE_MB = 10;
export const DEFAULT_ACCEPTED_IMAGE_MIME_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif'
];
