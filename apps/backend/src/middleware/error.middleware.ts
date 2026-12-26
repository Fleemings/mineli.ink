import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ValidationFailedError, validationIssues } from '../contracts';

export function validate(schema: z.ZodType) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            throw new ValidationFailedError(validationIssues(result.error));
        }

        req.body = result.data;
        next();
    };
}