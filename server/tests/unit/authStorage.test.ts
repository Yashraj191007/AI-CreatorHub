import { describe, it, expect } from 'vitest';
import { parseStoredUser, classifyAuthVerifyError } from '../../../src/utils/authStorage.js';

describe('Auth Storage & Session Verification Helpers', () => {
  it('should safely return null for malformed JSON or invalid stored user structures', () => {
    expect(parseStoredUser(null)).toBeNull();
    expect(parseStoredUser('')).toBeNull();
    expect(parseStoredUser('{corrupted_json')).toBeNull();
    expect(parseStoredUser('[]')).toBeNull();
    expect(parseStoredUser(JSON.stringify({ email: 'a@b.com' }))).toBeNull();
    expect(
      parseStoredUser(
        JSON.stringify({ id: '1', name: 'Test', email: 'a@b.com', role: 'SUPERUSER' })
      )
    ).toBeNull();
  });

  it('should parse a valid stored user object', () => {
    const validUser = {
      id: 'user_123',
      name: 'Jane Creator',
      email: 'jane@example.com',
      role: 'USER',
      authProvider: 'local',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    expect(parseStoredUser(JSON.stringify(validUser))).toEqual(validUser);
  });

  it('should clear on 401/403 and preserve session on transient network/5xx errors', () => {
    expect(classifyAuthVerifyError({ response: { status: 401 } })).toBe('clear');
    expect(classifyAuthVerifyError({ response: { status: 403 } })).toBe('disabled');
    expect(classifyAuthVerifyError({ response: { status: 500 } })).toBe('preserve');
    expect(classifyAuthVerifyError({ response: { status: 503 } })).toBe('preserve');
    expect(classifyAuthVerifyError(new Error('Network Error'))).toBe('preserve');
    expect(classifyAuthVerifyError({ code: 'ECONNABORTED' })).toBe('preserve');
  });
});
