import { HttpErrorResponse } from '@angular/common/http';
import { API_ERROR_CODES, VALIDATION_ERROR_CODES } from '@mineli-ink/shared';
import { readApiError } from './api-error.utils';
import enGB from '../../assets/i18n/en-GB.json';
import esMX from '../../assets/i18n/es-MX.json';
import ptBR from '../../assets/i18n/pt-BR.json';

describe('readApiError', () => {
  it('has translations for every shared code in each supported locale', () => {
    for (const locale of [enGB, esMX, ptBR]) {
      expect(Object.keys(locale.apiErrors.codes).sort()).toEqual(
        Object.values(API_ERROR_CODES).sort()
      );
      expect(Object.keys(locale.apiErrors.validation).sort()).toEqual(
        Object.values(VALIDATION_ERROR_CODES).sort()
      );
    }
  });
  it('uses codes rather than HTTP status or server messages', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: { success: false, code: API_ERROR_CODES.FLASH_UNAVAILABLE, message: 'Changed message' }
    });

    expect(readApiError(error)).toEqual({
      messageKey: 'apiErrors.codes.FLASH_UNAVAILABLE',
      details: []
    });
  });

  it('translates every structured validation detail without exposing server text', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: {
        success: false,
        code: API_ERROR_CODES.VALIDATION_FAILED,
        message: 'Server text',
        details: [
          {
            field: 'password',
            code: VALIDATION_ERROR_CODES.PASSWORD_UPPERCASE,
            message: 'Server text'
          },
          {
            field: 'password',
            code: VALIDATION_ERROR_CODES.PASSWORD_NUMBER,
            message: 'Server text'
          },
          { field: 'unrecognised', code: 'NEW_CODE', message: 'Server text' }
        ]
      }
    });

    expect(readApiError(error).details).toEqual([
      {
        fieldKey: 'apiErrors.fields.password',
        messageKey: 'apiErrors.validation.PASSWORD_UPPERCASE'
      },
      { fieldKey: 'apiErrors.fields.password', messageKey: 'apiErrors.validation.PASSWORD_NUMBER' },
      { fieldKey: 'apiErrors.fields.unknown', messageKey: 'apiErrors.validation.INVALID_INPUT' }
    ]);
  });

  it('uses a generic message for unknown codes, invalid bodies and network errors', () => {
    for (const error of [
      new HttpErrorResponse({
        status: 409,
        error: { success: false, code: 'NEW_CODE', message: 'Internal text' }
      }),
      new HttpErrorResponse({ status: 401, error: { error: 'Invalid credentials' } }),
      new HttpErrorResponse({
        status: 400,
        error: {
          success: false,
          code: API_ERROR_CODES.VALIDATION_FAILED,
          message: 'Invalid',
          details: [{}]
        }
      }),
      new Error('network error')
    ]) {
      expect(readApiError(error)).toEqual({ messageKey: 'apiErrors.generic', details: [] });
    }
  });
});
