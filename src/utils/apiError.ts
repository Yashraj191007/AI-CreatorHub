/**
 * Safely extracts a user-facing error message from an Axios/API error response.
 * Checks structured validation details first, then error/message fields,
 * and falls back cleanly when the response is unavailable or malformed.
 */
export function getApiErrorMessage(error: unknown, fallback: string = 'An unexpected error occurred.'): string {
  if (!error || typeof error !== 'object') {
    return fallback;
  }

  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const record = data as {
      details?: Array<{ message?: unknown }>;
      error?: unknown;
      message?: unknown;
    };

    if (Array.isArray(record.details) && record.details.length > 0) {
      const firstDetail = record.details[0]?.message;
      if (typeof firstDetail === 'string' && firstDetail.trim()) {
        return firstDetail.trim();
      }
    }

    if (typeof record.error === 'string' && record.error.trim()) {
      return record.error.trim();
    }

    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message.trim();
    }
  }

  return fallback;
}
