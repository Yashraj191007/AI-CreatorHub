import type { User } from '../types';

/**
 * Safely parses and validates a stored user JSON string from localStorage.
 * Returns null if the string is malformed JSON or lacks required User fields.
 */
export function parseStoredUser(raw: string | null): User | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const candidate = parsed as Partial<User>;
    const hasId =
      (typeof candidate.id === 'string' && candidate.id.trim().length > 0) ||
      (typeof candidate._id === 'string' && candidate._id.trim().length > 0);
    const hasName = typeof candidate.name === 'string' && candidate.name.trim().length > 0;
    const hasEmail = typeof candidate.email === 'string' && candidate.email.trim().length > 0;
    const hasValidRole = candidate.role === 'USER' || candidate.role === 'ADMIN';

    if (!hasId || !hasName || !hasEmail || !hasValidRole) {
      return null;
    }

    return candidate as User;
  } catch {
    return null;
  }
}

export type AuthVerifyFailureAction = 'clear' | 'disabled' | 'preserve';

/**
 * Classifies `/api/auth/me` verification failures:
 * - 401: token is invalid/expired -> clear session
 * - 403: account disabled / access denied -> clear session
 * - Network error, timeout, 5xx, etc.: transient failure -> preserve existing session
 */
export function classifyAuthVerifyError(error: unknown): AuthVerifyFailureAction {
  const status = (error as { response?: { status?: number } })?.response?.status;
  if (status === 401) {
    return 'clear';
  }
  if (status === 403) {
    return 'disabled';
  }
  return 'preserve';
}
