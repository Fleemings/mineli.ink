import { HttpErrorResponse } from '@angular/common/http';
import { API_ERROR_CODES, VALIDATION_ERROR_CODES } from '@mineli-ink/shared';

export type ApiErrorDetailView = {
  fieldKey: string;
  messageKey: string;
};

export type ApiErrorView = {
  messageKey: string;
  details: ApiErrorDetailView[];
};

const errorCodes: ReadonlySet<string> = new Set(Object.values(API_ERROR_CODES));
const validationCodes: ReadonlySet<string> = new Set(Object.values(VALIDATION_ERROR_CODES));
const fields: ReadonlySet<string> = new Set([
  'name',
  'email',
  'password',
  'phoneNumber',
  'token',
  'idToken',
  'body',
  'path',
  'file',
  'files',
  'category',
  'categoryId',
  'subCategory',
  'subCategoryNames',
  'productId',
  'intent',
  'description',
  'imageUrls',
  'size',
  'price',
  'status',
  'referenceImages',
  'placementPhoto',
  'placement',
  'approximateSize',
  'likedWorkReason',
  'availabilityYear',
  'availabilityMonths',
  'availabilityWeekdays',
  'createdAt',
  'entityType',
  'value',
  'key',
  'sourceLocale',
  'snapshotId'
]);

function readDetail(entry: unknown): ApiErrorDetailView | null {
  if (typeof entry !== 'object' || entry === null) {
    return null;
  }
  const detail = entry as Record<string, unknown>;
  if (
    typeof detail['field'] !== 'string' ||
    typeof detail['code'] !== 'string' ||
    typeof detail['message'] !== 'string'
  ) {
    return null;
  }
  const field = detail['field'].split('.')[0];
  return {
    fieldKey: fields.has(field) ? `apiErrors.fields.${field}` : 'apiErrors.fields.unknown',
    messageKey: validationCodes.has(detail['code'])
      ? `apiErrors.validation.${detail['code']}`
      : 'apiErrors.validation.INVALID_INPUT'
  };
}

export function readApiError(error: unknown): ApiErrorView {
  const fallback: ApiErrorView = { messageKey: 'apiErrors.generic', details: [] };
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }

  const rawBody: unknown = error.error;
  if (typeof rawBody !== 'object' || rawBody === null) {
    return fallback;
  }
  const body = rawBody as Record<string, unknown>;
  if (
    body['success'] !== false ||
    typeof body['code'] !== 'string' ||
    typeof body['message'] !== 'string'
  ) {
    return fallback;
  }

  const code = body['code'];
  if (!errorCodes.has(code) || (body['details'] !== undefined && !Array.isArray(body['details']))) {
    return fallback;
  }
  const details: ApiErrorDetailView[] = [];
  if (Array.isArray(body['details'])) {
    for (const entry of body['details'] as unknown[]) {
      const detail = readDetail(entry);
      if (!detail) {
        return fallback;
      }
      details.push(detail);
    }
  }
  return {
    messageKey: `apiErrors.codes.${code}`,
    details
  };
}
