import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { app } from '../../app.js';
import { connectTestDB, closeTestDB, clearTestDB } from '../setup.js';
import { User } from '../../models/User.js';
import { getJwtSecret, getJwtExpiresIn } from '../../utils/jwtConfig.js';
import { generateOAuthState, issueUserToken } from '../../services/oauthService.js';

const ORIGINAL_NODE_ENV = process.env.NODE_ENV;
const ORIGINAL_JWT_SECRET = process.env.JWT_SECRET;
const ORIGINAL_JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN;

beforeAll(async () => {
  await connectTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

afterEach(async () => {
  process.env.NODE_ENV = ORIGINAL_NODE_ENV;
  if (ORIGINAL_JWT_SECRET === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = ORIGINAL_JWT_SECRET;
  }
  if (ORIGINAL_JWT_EXPIRES_IN === undefined) {
    delete process.env.JWT_EXPIRES_IN;
  } else {
    process.env.JWT_EXPIRES_IN = ORIGINAL_JWT_EXPIRES_IN;
  }
  await clearTestDB();
});

describe('JWT Production Security & Fail-Closed Configuration', () => {
  it('should throw a clear configuration error in production when JWT_SECRET is missing', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;

    expect(() => getJwtSecret()).toThrow(/JWT_SECRET environment variable is required in production/i);
  });

  it('should throw in production when JWT_SECRET is only whitespace', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = '   ';

    expect(() => getJwtSecret()).toThrow(/JWT_SECRET environment variable is required in production/i);
  });

  it('should return configured JWT_SECRET in production when set', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'prod_strong_secret_value_123456';

    expect(getJwtSecret()).toBe('prod_strong_secret_value_123456');
  });

  it('should preserve development/test fallback secret when JWT_SECRET is unset outside production', () => {
    process.env.NODE_ENV = 'test';
    delete process.env.JWT_SECRET;

    expect(getJwtSecret()).toBe('aicreatorhub_secure_jwt_secret_key_2026_xyz');
    expect(getJwtExpiresIn()).toBe('7d');
  });

  it('should fail closed (500 configuration error) in protect middleware when JWT_SECRET is missing in production', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer some.jwt.token');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('Internal Server Error');
  });

  it('should fail closed during login token issuance when JWT_SECRET is missing in production', async () => {
    await User.create({
      name: 'Prod Test User',
      email: 'prodjwt@example.com',
      password: 'password123',
      role: 'USER',
    });

    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'prodjwt@example.com', password: 'password123' });

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('Internal Server Error');
  });

  it('should fail closed in OAuth state generation and token issuance when JWT_SECRET is missing in production', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;

    expect(() => generateOAuthState('google')).toThrow(/JWT_SECRET/i);
    expect(() => issueUserToken('507f1f77bcf86cd799439011')).toThrow(/JWT_SECRET/i);
  });

  it('should return 500 server configuration error (not 400 or secret leak) on OAuth callback when JWT_SECRET is missing in production', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;

    const apiRes = await request(app)
      .get('/api/auth/google/callback?code=mock_code&state=mock_state&format=json');

    expect(apiRes.status).toBe(500);
    expect(apiRes.body.success).toBe(false);
    expect(apiRes.body.error).toBe('Internal Server Error');

    const browserRes = await request(app)
      .get('/api/auth/google/callback?code=mock_code&state=mock_state')
      .set('Accept', 'text/html')
      .set('Cookie', ['oauth_state_google=mock_nonce']);

    expect(browserRes.status).toBe(500);
    expect(browserRes.body.success).toBe(false);
    expect(browserRes.body.error).toBe('Internal Server Error');
  });

  it('should reject insecure placeholder, dev-fallback, or too-short JWT_SECRET in production', async () => {
    process.env.NODE_ENV = 'production';

    for (const badSecret of [
      'aicreatorhub_secure_jwt_secret_key_2026_xyz',
      'your_jwt_secret_key_here',
      'short_secret',
    ]) {
      process.env.JWT_SECRET = badSecret;
      expect(() => getJwtSecret()).toThrow(/JWT_SECRET configuration is invalid or insecure/i);

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer some.jwt.token');
      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Internal Server Error');
    }
  });
});
