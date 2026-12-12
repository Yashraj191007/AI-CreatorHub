export interface OAuthCallbackParams {
  oauthCode: string | null;
  returnTo: string;
  oauthError: string | null;
}

/**
 * Resolves the Google OAuth initiation URL, respecting VITE_API_URL when configured
 * for split frontend/backend deployments.
 */
export function getGoogleAuthStartUrl(apiBaseUrl?: string): string {
  const rawBase = apiBaseUrl !== undefined ? apiBaseUrl : (import.meta as any).env?.VITE_API_URL;
  const base = (rawBase?.trim() || '/api').replace(/\/+$/, '');
  return `${base}/auth/google`;
}

/**
 * Sanitizes client-side post-OAuth redirect paths to prevent open-redirect attacks.
 */
export function sanitizeClientReturnTo(returnTo?: string | null): string {
  if (!returnTo || typeof returnTo !== 'string') {
    return '/dashboard';
  }
  const trimmed = returnTo.trim();
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.includes(':') &&
    !trimmed.includes('\\')
  ) {
    return trimmed;
  }
  return '/dashboard';
}

/**
 * Parses OAuth callback query parameters from window.location.search.
 */
export function parseOAuthCallbackParams(search: string): OAuthCallbackParams {
  const params = new URLSearchParams(search);
  return {
    oauthCode: params.get('oauth_code'),
    returnTo: sanitizeClientReturnTo(params.get('return_to')),
    oauthError: params.get('error'),
  };
}
