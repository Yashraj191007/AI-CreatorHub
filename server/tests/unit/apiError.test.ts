import { describe, it, expect } from 'vitest';
import { getApiErrorMessage } from '../../../src/utils/apiError.js';

describe('API Error Message Extraction Helper', () => {
  it('should extract details[0].message from Zod 422 validation responses', () => {
    const err = {
      response: {
        data: {
          error: 'Validation Error',
          details: [{ field: 'name', message: 'Name must be at least 2 characters' }],
        },
      },
    };
    expect(getApiErrorMessage(err, 'Fallback')).toBe('Name must be at least 2 characters');
  });

  it('should extract response.data.error or response.data.message when details are absent', () => {
    expect(getApiErrorMessage({ response: { data: { error: 'Invalid credentials' } } }, 'Fallback')).toBe(
      'Invalid credentials'
    );
    expect(getApiErrorMessage({ response: { data: { message: 'Rate limit exceeded' } } }, 'Fallback')).toBe(
      'Rate limit exceeded'
    );
  });

  it('should return fallback when response is missing or malformed', () => {
    expect(getApiErrorMessage(null, 'Default fallback')).toBe('Default fallback');
    expect(getApiErrorMessage(new Error('Network timeout'), 'Default fallback')).toBe('Default fallback');
    expect(getApiErrorMessage({ response: { data: 'raw html' } }, 'Default fallback')).toBe('Default fallback');
  });
});
