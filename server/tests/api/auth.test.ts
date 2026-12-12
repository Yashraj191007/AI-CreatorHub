import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { app } from '../../app.js';
import { connectTestDB, closeTestDB, clearTestDB } from '../setup.js';
import { User } from '../../models/User.js';

beforeAll(async () => {
  await connectTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

describe('Auth API Endpoints', () => {
  it('should register a new user successfully', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test User',
        email: 'test@example.com',
        password: 'password123'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('test@example.com');
    expect(res.body.user.authProvider).toBe('local');
    expect(res.body.user.password).toBeUndefined();
  });

  it('should prevent duplicate registration with the same email', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'password123'
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: 'test@example.com',
      password: 'newpassword'
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('should login an existing user', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'password123'
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'password123'
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.authProvider).toBe('local');
    expect(res.body.user.password).toBeUndefined();
  });

  it('should reject login with incorrect password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'password123'
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'wrongpassword'
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('should change password for a local user and allow login with the new password', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Password User',
      email: 'pwchange@example.com',
      password: 'oldpassword123',
    });
    const token = regRes.body.token;

    const changeRes = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'oldpassword123',
        newPassword: 'newpassword456',
      });

    expect(changeRes.status).toBe(200);
    expect(changeRes.body.success).toBe(true);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'pwchange@example.com',
      password: 'newpassword456',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
  });

  it('should reject password change when current password is incorrect (400)', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Wrong Pw User',
      email: 'wrongpw@example.com',
      password: 'oldpassword123',
    });

    const changeRes = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${regRes.body.token}`)
      .send({
        currentPassword: 'wrong_current_password',
        newPassword: 'newpassword456',
      });

    expect(changeRes.status).toBe(400);
    expect(changeRes.body.success).toBe(false);
    expect(changeRes.body.error).toContain('Current password is incorrect');
  });

  it('should reject password change when new password is invalid (422)', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Short Pw User',
      email: 'shortpw@example.com',
      password: 'oldpassword123',
    });

    const changeRes = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${regRes.body.token}`)
      .send({
        currentPassword: 'oldpassword123',
        newPassword: '123',
      });

    expect(changeRes.status).toBe(422);
    expect(changeRes.body.success).toBe(false);
  });

  it('should reject password change for OAuth-only accounts without a local password (400)', async () => {
    const oauthUser = await User.create({
      name: 'OAuth Only',
      email: 'oauthpw@example.com',
      authProvider: 'google',
      googleId: 'google_pw_test_999',
      role: 'USER',
    });

    const loginAttempt = await request(app).post('/api/auth/register').send({
      name: 'Helper',
      email: 'helper@example.com',
      password: 'password123',
    });
    expect(loginAttempt.status).toBe(201);

    const { issueUserToken } = await import('../../services/oauthService.js');
    const oauthToken = issueUserToken(oauthUser._id.toString());

    const changeRes = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${oauthToken}`)
      .send({
        currentPassword: 'anypassword',
        newPassword: 'newpassword456',
      });

    expect(changeRes.status).toBe(400);
    expect(changeRes.body.success).toBe(false);
  });
});
