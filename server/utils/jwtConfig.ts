const DEV_FALLBACK_JWT_SECRET = 'aicreatorhub_secure_jwt_secret_key_2026_xyz';
const INSECURE_PRODUCTION_SECRETS = new Set([
  DEV_FALLBACK_JWT_SECRET,
  'your_jwt_secret_key_here',
  'secret',
  'changeme',
]);
const MIN_PRODUCTION_SECRET_LENGTH = 16;

/**
 * Resolves the JWT signing and verification secret.
 * In production, strictly requires a strong process.env.JWT_SECRET and fails closed if missing or insecure.
 * In development and test environments, preserves a local fallback when unset.
 */
export function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();

  if (process.env.NODE_ENV === 'production') {
    if (!configured) {
      throw new Error(
        '[FATAL] JWT_SECRET environment variable is required in production. Refusing to use insecure fallback secret.'
      );
    }
    if (
      INSECURE_PRODUCTION_SECRETS.has(configured) ||
      configured.length < MIN_PRODUCTION_SECRET_LENGTH
    ) {
      throw new Error(
        `[FATAL] JWT_SECRET configuration is invalid or insecure for production (minimum ${MIN_PRODUCTION_SECRET_LENGTH} characters, no placeholder/dev secrets).`
      );
    }
    return configured;
  }

  return configured || DEV_FALLBACK_JWT_SECRET;
}

/**
 * Identifies fatal JWT configuration errors so controllers/middleware return HTTP 500 rather than 400/401.
 */
export function isJwtConfigError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : '';
  return (
    message.includes('JWT_SECRET environment variable is required') ||
    message.includes('JWT_SECRET configuration is invalid or insecure')
  );
}

/**
 * Resolves the JWT expiration duration (default: '7d').
 */
export function getJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN?.trim() || '7d';
}
