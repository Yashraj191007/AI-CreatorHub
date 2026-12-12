import { describe, it, expect } from 'vitest';
import {
  getGoogleAuthStartUrl,
  sanitizeClientReturnTo,
  parseOAuthCallbackParams,
} from '../../../src/utils/oauthClient.js';

describe('Frontend OAuth Client Helpers', () => {
  it('should build /api/auth/google for default relative API base and empty string', () => {
    expect(getGoogleAuthStartUrl('/api')).toBe('/api/auth/google');
    expect(getGoogleAuthStartUrl('')).toBe('/api/auth/google');
    expect(getGoogleAuthStartUrl('   ')).toBe('/api/auth/google');
  });

  it('should build full backend OAuth URL when VITE_API_URL is configured', () => {
    expect(getGoogleAuthStartUrl('https://api.aicreatorhub.com/api/')).toBe(
      'https://api.aicreatorhub.com/api/auth/google'
    );
  });

  it('should sanitize unsafe return_to URLs to /dashboard', () => {
    expect(sanitizeClientReturnTo('https://evil.com')).toBe('/dashboard');
    expect(sanitizeClientReturnTo('//evil.com/phish')).toBe('/dashboard');
    expect(sanitizeClientReturnTo('javascript:alert(1)')).toBe('/dashboard');
    expect(sanitizeClientReturnTo('/\\evil.com')).toBe('/dashboard');
    expect(sanitizeClientReturnTo('/ai-assistant')).toBe('/ai-assistant');
  });

  it('should parse oauth_code, return_to, and error from query string safely including literal %', () => {
    const parsedSuccess = parseOAuthCallbackParams('?oauth_code=abc123&return_to=%2Fcontent');
    expect(parsedSuccess).toEqual({
      oauthCode: 'abc123',
      returnTo: '/content',
      oauthError: null,
    });

    const parsedError = parseOAuthCallbackParams('?error=User%20canceled%20login');
    expect(parsedError).toEqual({
      oauthCode: null,
      returnTo: '/dashboard',
      oauthError: 'User canceled login',
    });

    const parsedPercentError = parseOAuthCallbackParams('?error=100%25%20invalid%20state');
    expect(parsedPercentError).toEqual({
      oauthCode: null,
      returnTo: '/dashboard',
      oauthError: '100% invalid state',
    });
  });
});
