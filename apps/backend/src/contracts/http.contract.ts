import { z } from 'zod';

export const validationErrorSchema = z.object({
    field: z.string().min(1),
    message: z.string().min(1),
});

export function apiSuccessResponseSchema<T extends z.ZodTypeAny>(dataSchema: T) {
    return z.object({
        success: z.literal(true),
        data: dataSchema,
    });
}

export type ValidationError = z.infer<typeof validationErrorSchema>;
