/**
 * Returns whether quick demo account helpers are enabled (development only).
 */
export function isDemoModeEnabled(isDev: boolean = import.meta.env.DEV): boolean {
  return Boolean(import.meta.env.DEV && isDev);
}

/**
 * Returns initial login form credentials.
 * In production builds, Vite replaces import.meta.env.DEV with false so demo credentials are eliminated.
 */
export function getInitialLoginCredentials(
  isDev: boolean = import.meta.env.DEV
): { email: string; password: string } {
  if (import.meta.env.DEV && isDev) {
    return {
      email: 'creator@aicreatorhub.com',
      password: 'creatorpassword123',
    };
  }
  return { email: '', password: '' };
}
