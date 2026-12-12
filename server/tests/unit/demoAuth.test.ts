import { describe, it, expect } from 'vitest';
import { isDemoModeEnabled, getInitialLoginCredentials } from '../../../src/utils/demoAuth.js';

describe('Demo Credentials Production Gating', () => {
  it('should disable demo mode and return empty credentials in production', () => {
    expect(isDemoModeEnabled(false)).toBe(false);
    expect(getInitialLoginCredentials(false)).toEqual({ email: '', password: '' });
  });

  it('should enable demo mode and pre-fill local demo credentials in development', () => {
    expect(isDemoModeEnabled(true)).toBe(true);
    expect(getInitialLoginCredentials(true)).toEqual({
      email: 'creator@aicreatorhub.com',
      password: 'creatorpassword123',
    });
  });
});
