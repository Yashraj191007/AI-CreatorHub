import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const safeAvatarSchema = z
  .string()
  .trim()
  .max(500, 'Avatar URL cannot exceed 500 characters')
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('/uploads/') ||
      /^https?:\/\/[^\s<>"']+$/i.test(val),
    'Avatar must be a valid HTTP(S) URL or uploaded media path'
  );

const safeHandleSchema = z
  .string()
  .trim()
  .max(150, 'Social handle cannot exceed 150 characters')
  .refine(
    (val) => !/javascript:/i.test(val) && !/<\s*script/i.test(val),
    'Social handle contains unsafe content'
  );

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name cannot exceed 100 characters').optional(),
    bio: z.string().trim().max(500, 'Bio cannot exceed 500 characters').optional(),
    avatar: safeAvatarSchema.optional(),
    socialHandles: z
      .object({
        twitter: safeHandleSchema.optional(),
        instagram: safeHandleSchema.optional(),
        youtube: safeHandleSchema.optional(),
        linkedin: safeHandleSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const oauthExchangeSchema = z.object({
  code: z.string().min(1, 'Authorization code is required'),
  state: z.string().min(1, 'OAuth state is required'),
  redirectUri: z.string().url('Invalid redirect URL').optional(),
});

export const oauthCodeExchangeSchema = z.object({
  code: z.string().min(16, 'Invalid exchange code').max(128, 'Invalid exchange code'),
});


