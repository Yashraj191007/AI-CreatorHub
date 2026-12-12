import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { app } from '../../app.js';
import { connectTestDB, closeTestDB, clearTestDB } from '../setup.js';

beforeAll(async () => {
  await connectTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

describe('Profile Input Validation & Sanitization API Tests', () => {
  let token: string;

  beforeEach(async () => {
    await clearTestDB();
    const res = await request(app).post('/api/auth/register').send({
      name: 'Profile Creator',
      email: 'profile@example.com',
      password: 'password123',
    });
    token = res.body.token;
  });

  it('should accept legitimate profile updates with valid fields and social handles', async () => {
    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Updated Creator Name',
        bio: 'Tech & AI content creator sharing tutorials.',
        avatar: '/uploads/avatar-123.png',
        socialHandles: {
          twitter: '@creator_ai',
          youtube: 'https://youtube.com/@creator_ai',
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user.name).toBe('Updated Creator Name');
    expect(res.body.user.bio).toBe('Tech & AI content creator sharing tutorials.');
    expect(res.body.user.avatar).toBe('/uploads/avatar-123.png');
    expect(res.body.user.socialHandles.twitter).toBe('@creator_ai');
  });

  it('should reject invalid types and unexpected mass-assignment fields (422)', async () => {
    const invalidTypeRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: { $ne: '' } });

    expect(invalidTypeRes.status).toBe(422);
    expect(invalidTypeRes.body.success).toBe(false);

    const extraFieldRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Legit Name', role: 'ADMIN' });

    expect(extraFieldRes.status).toBe(422);
    expect(extraFieldRes.body.success).toBe(false);
  });

  it('should reject oversized profile fields (422)', async () => {
    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'A'.repeat(101),
        bio: 'B'.repeat(501),
      });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });

  it('should sanitize script tags in bio and reject unsafe javascript: avatar/handle URLs', async () => {
    const sanitizeRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bio: 'Hello <script>alert(1)</script>world',
      });

    expect(sanitizeRes.status).toBe(200);
    expect(sanitizeRes.body.user.bio).toBe('Hello world');

    const unsafeAvatarRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        avatar: 'javascript:alert(1)',
      });

    expect(unsafeAvatarRes.status).toBe(422);
    expect(unsafeAvatarRes.body.success).toBe(false);
  });
});
