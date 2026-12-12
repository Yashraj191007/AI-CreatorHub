const INTERNAL_ERROR_PATTERN =
  /E11000|duplicate key|dup key|collection:|index:|MongoServerError|MongoError|MongooseError|PrismaClient|P\d{4}|SQLSTATE|SELECT\s+\S+\s+FROM|INSERT\s+INTO|UPDATE\s+\S+\s+SET|DELETE\s+FROM|PostgreSQL|Redis|ECONNREFUSED|ETIMEDOUT|ECONNRESET|ENOTFOUND|EAI_AGAIN|ENOENT|EACCES|EADDRINUSE|TypeError:|ReferenceError:|SyntaxError:|RangeError:|ERR_[A-Z0-9_]+|JsonWebTokenError|TokenExpiredError|NotBeforeError|\bjwt\b|GoogleGenAI|GenerativeAI|GEMINI_API_KEY|GOOGLE_CLIENT|mongodb(?:\+srv)?:\/\/|postgres(?:ql)?:\/\/|rediss?:\/\/|Bearer\s+[A-Za-z0-9._-]+|Request failed with status code|\[object Object\]|^\s*\{.*\}\s*$|at\s+\S+\s+\(|[A-Za-z]:\\[^\s]+|\/(?:app|home|usr|var|src|server)\/[^\s]+\.(?:ts|tsx|js|cjs)/i;

const SAFE_KNOWN_MESSAGES: Array<{ pattern: RegExp; message?: string }> = [
  { pattern: /^Invalid credentials\.?$/i, message: 'Invalid email or password. Please try again.' },
  { pattern: /^Current password is incorrect\.?$/i },
  { pattern: /^User with this email already exists\.?$/i },
  { pattern: /^An account with these details already exists\.?$/i },
  { pattern: /^Not authenticated\.?$/i, message: 'Your session has expired. Please sign in again.' },
  { pattern: /^Your account has been disabled/i, message: 'Your account has been disabled. Please contact support.' },
  { pattern: /registered using .* OAuth/i },
  { pattern: /^File size exceeds maximum permitted limit/i },
  { pattern: /^Invalid file type/i },
  { pattern: /^No file uploaded/i },
  { pattern: /^Google account email is not verified/i },
  { pattern: /^Account collision:/i },
  { pattern: /^OAuth state has expired/i },
  { pattern: /^Invalid or expired OAuth exchange code/i },
  { pattern: /^Google OAuth canceled/i },
  { pattern: /^Plan not found$/i, message: 'Selected plan could not be found.' },
  { pattern: /^Content not found$/i },
  { pattern: /^User not found$/i },
  { pattern: /^Rate limit exceeded$/i, message: 'Too many requests. Please wait and try again.' },
];

const SAFE_VALIDATION_MESSAGE = /^[A-Za-z0-9\s.,'’"!?()/:_-]{3,160}$/;

/**
 * Ensures raw database, infrastructure, provider, or stack-trace strings are never displayed to users.
 */
export function sanitizeUserErrorMessage(message: unknown, fallback: string): string {
  if (typeof message !== 'string') {
    return fallback;
  }
  const trimmed = message.trim();
  if (!trimmed || INTERNAL_ERROR_PATTERN.test(trimmed)) {
    return fallback;
  }

  for (const entry of SAFE_KNOWN_MESSAGES) {
    if (entry.pattern.test(trimmed)) {
      return entry.message || trimmed;
    }
  }

  if (SAFE_VALIDATION_MESSAGE.test(trimmed)) {
    return trimmed;
  }

  return fallback;
}

/**
 * Sanitizes OAuth callback query error parameters before rendering in the UI.
 */
export function sanitizeOAuthErrorParam(oauthError: string | null | undefined): string | null {
  if (!oauthError || typeof oauthError !== 'string') {
    return null;
  }
  return sanitizeUserErrorMessage(
    oauthError,
    'Unable to complete Google sign-in right now. Please try again shortly.'
  );
}

/**
 * Safely normalizes Axios/API/network errors into user-friendly, actionable messages.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback: string = 'Something unexpected happened. Please try again.'
): string {
  if (!error || typeof error !== 'object') {
    return fallback;
  }

  const errObj = error as {
    code?: string;
    message?: string;
    isAxiosError?: boolean;
    response?: { status?: number; data?: unknown };
  };

  if (!errObj.response) {
    if (
      errObj.isAxiosError ||
      errObj.code === 'ERR_NETWORK' ||
      errObj.code === 'ECONNABORTED' ||
      errObj.message === 'Network Error'
    ) {
      return 'Unable to connect. Please check your internet connection.';
    }
    return fallback;
  }

  const status = errObj.response.status;
  if (typeof status === 'number') {
    if (status >= 500) {
      return fallback;
    }
    if (status === 429) {
      return 'Too many requests. Please wait and try again.';
    }
    if (status === 403) {
      const rawError = (errObj.response.data as { error?: unknown } | undefined)?.error;
      if (typeof rawError === 'string' && /disabled/i.test(rawError)) {
        return 'Your account has been disabled. Please contact support.';
      }
      return 'You do not have permission to perform this action.';
    }
  }

  const data = errObj.response.data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const record = data as {
      details?: Array<{ message?: unknown }>;
      error?: unknown;
      message?: unknown;
    };

    if (Array.isArray(record.details) && record.details.length > 0) {
      const firstDetail = record.details[0]?.message;
      if (typeof firstDetail === 'string' && firstDetail.trim()) {
        return sanitizeUserErrorMessage(firstDetail, 'Please check the information you entered.');
      }
    }

    if (typeof record.error === 'string' && record.error.trim()) {
      return sanitizeUserErrorMessage(record.error, fallback);
    }

    if (typeof record.message === 'string' && record.message.trim()) {
      return sanitizeUserErrorMessage(record.message, fallback);
    }
  }

  if (status === 401) {
    return 'Your session has expired. Please sign in again.';
  }

  return fallback;
}
