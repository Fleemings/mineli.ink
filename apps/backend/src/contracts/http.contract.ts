import { z } from 'zod';
import { VALIDATION_ERROR_CODES, type ValidationErrorCode } from '@mineli-ink/shared';

export const validationErrorSchema = z.object({
    field: z.string(),
    code: z.enum(VALIDATION_ERROR_CODES),
    message: z.string().min(1),
});

export function apiSuccessResponseSchema<T extends z.ZodType>(dataSchema: T) {
    return z.object({
        success: z.literal(true),
        data: dataSchema,
    });
}

export type ValidationError = z.infer<typeof validationErrorSchema>;

export function validationIssues(error: z.ZodError): ValidationError[] {
    return error.issues.map((issue) => {
        let code: ValidationErrorCode;
        switch (issue.code) {
            case 'invalid_type': code = VALIDATION_ERROR_CODES.INVALID_TYPE; break;
            case 'invalid_value':
            case 'invalid_union': code = VALIDATION_ERROR_CODES.INVALID_VALUE; break;
            case 'invalid_format': code = VALIDATION_ERROR_CODES.INVALID_FORMAT; break;
            case 'too_small': code = VALIDATION_ERROR_CODES.TOO_SMALL; break;
            case 'too_big': code = VALIDATION_ERROR_CODES.TOO_BIG; break;
            case 'unrecognized_keys': code = VALIDATION_ERROR_CODES.UNRECOGNIZED_KEYS; break;
            case 'custom': {
                const customCode = issue.params?.['validationCode'];
                code = Object.values(VALIDATION_ERROR_CODES).find((value) => value === customCode)
                    ?? VALIDATION_ERROR_CODES.INVALID_INPUT;
                break;
            }
            default: code = VALIDATION_ERROR_CODES.INVALID_INPUT;
        }
        return { field: issue.path.map(String).join('.'), code, message: issue.message };
    });
}
