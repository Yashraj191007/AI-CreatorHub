import { z } from 'zod';

export const createContentSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title cannot exceed 200 characters'),
  body: z.string().min(1, 'Content body is required'),
  category: z.enum(['Social Media', 'Blog Post', 'Video Script', 'Newsletter', 'Ad Copy', 'Other']).optional(),
  tags: z.array(z.string()).optional(),
  status: z.enum(['draft', 'published']).optional(),
  platform: z.enum(['Instagram', 'YouTube', 'X/Twitter', 'LinkedIn', 'TikTok', 'Blog', 'General']).optional(),
  mediaUrl: z.string().optional(),
  aiCaptions: z.array(z.string()).optional(),
});

export const updateContentSchema = createContentSchema.partial();

export const CONTENT_CATEGORIES = ['Social Media', 'Blog Post', 'Video Script', 'Newsletter', 'Ad Copy', 'Other'] as const;
export const CONTENT_STATUSES = ['draft', 'published'] as const;
export const CONTENT_PLATFORMS = ['Instagram', 'YouTube', 'X/Twitter', 'LinkedIn', 'TikTok', 'Blog', 'General'] as const;

const optionalNonEmptyString = (maxLen: number) =>
  z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.string().trim().max(maxLen).optional()
  );

export const getContentsQuerySchema = z.object({
  search: optionalNonEmptyString(200),
  category: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.enum(CONTENT_CATEGORIES).optional()
  ),
  status: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.enum(CONTENT_STATUSES).optional()
  ),
  platform: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.enum(CONTENT_PLATFORMS).optional()
  ),
  tag: optionalNonEmptyString(100),
  page: z.preprocess(
    (val) => (val === undefined || val === '' ? '1' : val),
    z.string().regex(/^\d+$/, 'Page must be a positive integer').transform((v) => Math.max(1, parseInt(v, 10)))
  ),
  limit: z.preprocess(
    (val) => (val === undefined || val === '' ? '10' : val),
    z.string().regex(/^\d+$/, 'Limit must be a positive integer').transform((v) => Math.min(100, Math.max(1, parseInt(v, 10))))
  ),
});
