import { z } from 'zod';
import { NOTE_COLOURS, NOTE_SORTS } from '../types/note.js';

export const LIMITS = {
  titleMax: 200,
  contentMax: 100_000,
  tagMax: 32,
  tagsMax: 20,
  queryMax: 200,
} as const;

/**
 * Tags are normalised so "Work", " work " and "#work" all become "work".
 * This keeps tag filters predictable and prevents near-duplicate tags.
 */
const tagSchema = z
  .string({ error: 'Each tag must be a string' })
  .transform((t) => t.trim().replace(/^#+/, '').trim().toLowerCase())
  .pipe(
    z
      .string()
      .min(1, 'Tags cannot be empty')
      .max(LIMITS.tagMax, `Tags must be at most ${LIMITS.tagMax} characters`)
      .regex(/^[^,]+$/, 'Tags cannot contain commas'),
  );

const tagsSchema = z
  .array(tagSchema, { error: 'Tags must be an array of strings' })
  .transform((tags) => [...new Set(tags)])
  .pipe(z.array(z.string()).max(LIMITS.tagsMax, `A note can have at most ${LIMITS.tagsMax} tags`));

const titleSchema = z
  .string({ error: 'Title is required' })
  .trim()
  .min(1, 'Title is required')
  .max(LIMITS.titleMax, `Title must be at most ${LIMITS.titleMax} characters`);

const contentSchema = z
  .string({ error: 'Content must be a string' })
  .max(LIMITS.contentMax, `Content must be at most ${LIMITS.contentMax} characters`);

const colourSchema = z.enum(NOTE_COLOURS, { error: `Colour must be one of: ${NOTE_COLOURS.join(', ')}` });
const pinnedSchema = z.boolean({ error: 'Pinned must be true or false' });

/** POST /notes — `.strict()` rejects unknown keys such as id or createdAt. */
export const createNoteSchema = z
  .object(
    {
      title: titleSchema,
      content: contentSchema.default(''),
      tags: tagsSchema.default([]),
      colour: colourSchema.default('default'),
      pinned: pinnedSchema.default(false),
    },
    { error: 'Request body must be a JSON object' },
  )
  .strict();

/** PUT /notes/:id — every field optional, but at least one must be present. */
export const updateNoteSchema = z
  .object(
    {
      title: titleSchema.optional(),
      content: contentSchema.optional(),
      tags: tagsSchema.optional(),
      colour: colourSchema.optional(),
      pinned: pinnedSchema.optional(),
    },
    { error: 'Request body must be a JSON object' },
  )
  .strict()
  .refine((body) => Object.values(body).some((v) => v !== undefined), {
    message: 'Provide at least one field to update',
  });

const stringOrList = z
  .union([z.string(), z.array(z.string())])
  .transform((v) => (Array.isArray(v) ? v : v.split(',')))
  .transform((list) => list.map((t) => t.trim().replace(/^#+/, '').toLowerCase()).filter(Boolean));

/** GET /notes query string, e.g. ?q=meeting&tag=work&tag=urgent&pinned=true&sort=created-asc */
export const listQuerySchema = z.object({
  q: z.string().max(LIMITS.queryMax).optional(),
  tag: stringOrList.optional(),
  pinned: z
    .enum(['true', 'false', '1', '0'], { error: 'pinned must be true or false' })
    .transform((v) => v === 'true' || v === '1')
    .optional(),
  sort: z.enum(NOTE_SORTS, { error: `sort must be one of: ${NOTE_SORTS.join(', ')}` }).optional(),
});
