export interface FieldIssue {
  field: string;
  message: string;
}

export default class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly details?: FieldIssue[];

  constructor(message: string, statusCode = 500, details?: FieldIssue[]) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.isOperational = true;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }

  static validation(details: FieldIssue[]): AppError {
    return new AppError('Please fix the highlighted fields', 422, details);
  }

  static unauthorized(message = 'Authentication required'): AppError {
    return new AppError(message, 401);
  }

  static notFound(message = 'Not found'): AppError {
    return new AppError(message, 404);
  }

  static conflict(message: string, details?: FieldIssue[]): AppError {
    return new AppError(message, 409, details);
  }
}
