import { ApiError } from '../api/client';

export type FieldErrors = Record<string, string>;

// turns the api's [{ field, message }] list into { field: message }
export function fieldErrorsFrom(err: unknown): FieldErrors {
  if (!(err instanceof ApiError) || !err.details) return {};
  return Object.fromEntries(err.details.map((d) => [d.field, d.message]));
}

export function errorMessage(err: unknown, fallback = 'Something went wrong, please try again.') {
  return err instanceof Error && err.message ? err.message : fallback;
}
