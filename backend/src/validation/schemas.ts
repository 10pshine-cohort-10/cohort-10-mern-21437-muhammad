import { z } from 'zod';

const TAG_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} _-]*$/u;

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name is too long'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255, 'Email is too long'),
  // bcrypt only reads the first 72 bytes, so longer passwords would be silently truncated
  password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password must be 72 characters or fewer'),
});

export const profileSchema = registerSchema.pick({ name: true, email: true });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
});

const tagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(40, 'Tags can be at most 40 characters')
  .regex(TAG_PATTERN, 'Tags can only use letters, numbers, spaces, dashes and underscores');

export const noteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'Title must be 200 characters or fewer'),
  content: z.string().max(500_000, 'This note is too long').default(''),
  isPinned: z.boolean().default(false),
  tags: z
    .array(tagSchema)
    .max(10, 'Use at most 10 tags')
    .default([])
    .transform((tags) => [...new Set(tags)]),
});

export const importSchema = z.object({
  notes: z.array(noteSchema).min(1, 'The file has no notes').max(500, 'Import at most 500 notes at a time'),
});

export const noteIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  tag: z.string().trim().toLowerCase().max(40).optional(),
  pinned: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
});

export const exportQuerySchema = z.object({
  format: z.enum(['json', 'csv', 'md', 'doc', 'pdf']).default('json'),
  // "3,7,9": export just these notes, otherwise all of them
  ids: z
    .string()
    .regex(/^\d+(,\d+){0,499}$/, 'ids must be a comma separated list of note ids')
    .transform((value) => value.split(',').map(Number))
    .optional(),
});

export const importFileQuerySchema = z.object({
  format: z.enum(['csv', 'doc', 'docx']),
  name: z.string().trim().max(255).default('Imported note'),
});

export type ExportQuery = z.infer<typeof exportQuerySchema>;
export type ImportFileQuery = z.infer<typeof importFileQuerySchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type NoteBody = z.infer<typeof noteSchema>;
export type ImportBody = z.infer<typeof importSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
