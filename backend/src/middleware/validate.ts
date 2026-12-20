import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import AppError from '../utils/AppError';

type Source = 'body' | 'query' | 'params';

/**
 * Parses one part of the request with a zod schema and replaces it with the
 * parsed value, so handlers only ever see trimmed, typed data.
 */
export default function validate(schema: ZodTypeAny, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      next(AppError.validation(details));
      return;
    }
    // req.query is a getter in some Express versions, so assign through defineProperty
    Object.defineProperty(req, source, { value: result.data, writable: true, configurable: true });
    next();
  };
}
