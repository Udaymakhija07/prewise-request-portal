import { z } from 'zod';
import { CATEGORIES, PRIORITIES, REQUEST_STATUSES } from './types';

export const ExtractedMetadataSchema = z.object({
  summary: z.string().trim().min(1).max(500),
  suggestedCategory: z.enum(CATEGORIES),
  suggestedPriority: z.enum(PRIORITIES),
  estimatedImpact: z.string().trim().min(1).max(300),
  actionItems: z.array(z.string().trim().min(1).max(240)).max(10),
  tags: z.array(z.string().trim().min(1).max(40)).max(8),
  confidence: z.number().min(0).max(1),
  source: z.enum(['openai', 'gemini', 'heuristic']),
  riskLevel: z.enum(['Low', 'Medium', 'High']).optional(),
  complianceFlags: z.array(z.string().trim().min(1).max(80)).max(6).optional(),
});

export const CreateRequestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, 'Title must be at least 4 characters.')
    .max(140, 'Title must be at most 140 characters.'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(4000, 'Description must be at most 4000 characters.'),
  category: z.enum(CATEGORIES).default('Operations'),
  priority: z.enum(PRIORITIES).default('Medium'),
  estimatedCostUsd: z.number().min(0).max(10_000_000).nullable().optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD.')
    .nullable()
    .optional(),
  extractedMeta: ExtractedMetadataSchema.nullable().optional(),
  checklist: z.array(z.string().trim().min(2).max(180)).max(20).optional(),
});

export const UpdateDraftSchema = z
  .object({
    title: z.string().trim().min(4).max(140).optional(),
    description: z.string().trim().min(10).max(4000).optional(),
    category: z.enum(CATEGORIES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    estimatedCostUsd: z.number().min(0).max(10_000_000).nullable().optional(),
    dueDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD.')
      .nullable()
      .optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update.' });

export const TransitionRequestSchema = z.object({
  targetStatus: z.enum(['Submitted', 'Approved', 'Rejected', 'Cancelled']),
  remarks: z.string().trim().max(1000).optional(),
});

export const BatchTransitionSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1, 'Select at least one request.').max(25),
  targetStatus: z.enum(['Submitted', 'Approved', 'Rejected', 'Cancelled']),
  remarks: z.string().trim().max(1000).optional(),
});

export const AddChecklistSchema = z.object({
  label: z.string().trim().min(2, 'Checklist item must be at least 2 characters.').max(180),
});

export const ToggleChecklistSchema = z.object({
  itemId: z.string().trim().min(1),
  done: z.boolean(),
});

export const DeleteChecklistSchema = z.object({
  itemId: z.string().trim().min(1),
});

export const AddCommentSchema = z.object({
  body: z.string().trim().min(2, 'Comment cannot be empty.').max(1000),
});

export const ExtractRawTextSchema = z.object({
  rawText: z
    .string()
    .trim()
    .min(15, 'Paste at least 15 characters of unstructured request notes.')
    .max(8000, 'Input text must be at most 8000 characters.'),
});

export const ListRequestsQuerySchema = z.object({
  status: z.enum(REQUEST_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  category: z.enum(CATEGORIES).optional(),
  search: z.string().trim().max(120).optional(),
  mineOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export type CreateRequestInput = z.infer<typeof CreateRequestSchema>;
export type UpdateDraftInput = z.infer<typeof UpdateDraftSchema>;
export type TransitionRequestInput = z.infer<typeof TransitionRequestSchema>;
