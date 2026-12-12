import { describe, it, expect } from 'vitest';
import {
  getApiErrorMessage,
  sanitizeUserErrorMessage,
  sanitizeOAuthErrorParam,
} from '../../../src/utils/apiError.js';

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
    expect(
      getApiErrorMessage({ response: { status: 401, data: { error: 'Invalid credentials' } } }, 'Fallback')
    ).toBe('Invalid email or password. Please try again.');
    expect(
      getApiErrorMessage({ response: { status: 429, data: { message: 'Rate limit exceeded' } } }, 'Fallback')
    ).toBe('Too many requests. Please wait and try again.');
  });

  it('should return fallback when response is missing or malformed', () => {
    expect(getApiErrorMessage(null, 'Default fallback')).toBe('Default fallback');
    expect(getApiErrorMessage(new Error('Network timeout'), 'Default fallback')).toBe('Default fallback');
    expect(getApiErrorMessage({ response: { data: 'raw html' } }, 'Default fallback')).toBe('Default fallback');
  });

  it('should mask raw MongoDB, Prisma, Redis, JWT, and stack-trace errors with safe user messages', () => {
    const rawMongo =
      'E11000 duplicate key error collection: test.users index: username_1 dup key: { username: null }';
    expect(
      getApiErrorMessage({ response: { data: { error: rawMongo } } }, 'Safe login fallback')
    ).toBe('Safe login fallback');
    expect(sanitizeUserErrorMessage(rawMongo, 'Safe OAuth fallback')).toBe('Safe OAuth fallback');
    expect(sanitizeUserErrorMessage('MongoServerError: connection refused', 'Safe fallback')).toBe('Safe fallback');
    expect(sanitizeUserErrorMessage('PrismaClientKnownRequestError P2002', 'Safe fallback')).toBe('Safe fallback');
    expect(sanitizeUserErrorMessage('Error: boom\n    at handler (server.ts:10:5)', 'Safe fallback')).toBe(
      'Safe fallback'
    );
    expect(sanitizeUserErrorMessage('TypeError: Cannot read properties of undefined', 'Safe fallback')).toBe(
      'Safe fallback'
    );
    expect(sanitizeUserErrorMessage('connect ECONNREFUSED 127.0.0.1:6379', 'Safe fallback')).toBe('Safe fallback');
    expect(sanitizeUserErrorMessage('Redis client connection closed', 'Safe fallback')).toBe('Safe fallback');
    expect(sanitizeUserErrorMessage('JsonWebTokenError: invalid signature', 'Safe fallback')).toBe('Safe fallback');
    expect(sanitizeUserErrorMessage('GoogleGenAIError: GEMINI_API_KEY invalid', 'Safe fallback')).toBe(
      'Safe fallback'
    );
    expect(sanitizeUserErrorMessage('E:\\Downloads\\ai-creatorhub\\server\\app.ts:12', 'Safe fallback')).toBe(
      'Safe fallback'
    );
    expect(sanitizeUserErrorMessage('mongodb+srv://user:pass@cluster.mongodb.net/test', 'Safe fallback')).toBe(
      'Safe fallback'
    );
    expect(sanitizeUserErrorMessage('[object Object]', 'Safe fallback')).toBe('Safe fallback');
    expect(sanitizeUserErrorMessage('{"code":"INTERNAL"}', 'Safe fallback')).toBe('Safe fallback');
  });

  it('should always return fallback for 5xx responses even if error text looks benign', () => {
    const err500 = {
      response: {
        status: 500,
        data: { error: 'Unexpected internal failure detail' },
      },
    };
    expect(getApiErrorMessage(err500, 'Something went wrong. Please try again shortly.')).toBe(
      'Something went wrong. Please try again shortly.'
    );
  });

  it('should return user-friendly network error and sanitize OAuth query errors', () => {
    expect(
      getApiErrorMessage({ isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' }, 'Fallback')
    ).toBe('Unable to connect. Please check your internet connection.');
    expect(sanitizeOAuthErrorParam(null)).toBeNull();
    expect(
      sanitizeOAuthErrorParam('E11000 duplicate key error collection: test.users index: username_1')
    ).toBe('Unable to complete Google sign-in right now. Please try again shortly.');
    expect(sanitizeOAuthErrorParam('Google OAuth canceled: access_denied')).toBe(
      'Google OAuth canceled: access_denied'
    );
  });
});
