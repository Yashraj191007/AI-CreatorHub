import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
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

  it('should allow multiple users without usernames and preserve uniqueness for provided usernames', async () => {
    const res1 = await request(app).post('/api/auth/register').send({
      name: 'No Username One',
      email: 'nouser1@example.com',
      password: 'password123',
    });
    const res2 = await request(app).post('/api/auth/register').send({
      name: 'No Username Two',
      email: 'nouser2@example.com',
      password: 'password123',
    });
    expect(res1.status).toBe(201);
    expect(res2.status).toBe(201);

    // Explicit null and empty usernames should also be normalized and allowed across multiple documents
    const u3 = await User.create({
      name: 'Null Username',
      email: 'nulluser@example.com',
      password: 'password123',
      username: null as any,
    });
    expect(u3.username).toBeUndefined();

    const u4 = await User.create({
      name: 'Empty Username',
      email: 'emptyuser@example.com',
      password: 'password123',
      username: '',
    });
    expect(u4.username).toBeUndefined();

    // Even raw documents with explicit "" or null username in MongoDB must not collide
    await User.collection.insertMany([
      { name: 'Raw Empty 1', email: 'rawempty1@example.com', username: '', role: 'USER', status: 'active' },
      { name: 'Raw Empty 2', email: 'rawempty2@example.com', username: '', role: 'USER', status: 'active' },
      { name: 'Raw Null 1', email: 'rawnull1@example.com', username: null, role: 'USER', status: 'active' },
    ]);

    // Provided string usernames must remain unique
    await User.create({
      name: 'Unique Creator',
      email: 'uniquecreator1@example.com',
      password: 'password123',
      username: 'creator_unique',
    });

    await expect(
      User.create({
        name: 'Duplicate Creator',
        email: 'uniquecreator2@example.com',
        password: 'password123',
        username: 'creator_unique',
      })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('should reconcile a legacy non-sparse username_1 unique index and be idempotent on repeated runs', async () => {
    const { reconcileUserIndexes } = await import('../../models/User.js');
    // Reset to legacy non-partial unique username_1 index
    for (const idxName of ['username_1', 'username_partial_unique']) {
      try {
        await User.collection.dropIndex(idxName);
      } catch {
        // ignore if absent
      }
    }
    await User.collection.createIndex({ username: 1 }, { unique: true, name: 'username_1' });

    const firstResult = await reconcileUserIndexes();
    expect(firstResult.status).toBe('migrated');
    expect(firstResult.droppedIndexes).toContain('username_1');

    const indexes = await User.collection.indexes();
    const reconciled = indexes.find((i) => i.name === 'username_partial_unique');
    expect(reconciled?.unique).toBe(true);
    expect((reconciled?.partialFilterExpression as any)?.username?.$type).toBe('string');
    expect((reconciled?.partialFilterExpression as any)?.username?.$gt).toBe('');
    expect(indexes.find((i) => i.name === 'username_1')).toBeUndefined();

    // Repeated reconciliation must be a no-op
    const secondResult = await reconcileUserIndexes();
    expect(secondResult.status).toBe('noop');

    // Confirm multiple users without username can now be created
    const a = await request(app).post('/api/auth/register').send({
      name: 'After Reconcile A',
      email: 'reconcile_a@example.com',
      password: 'password123',
    });
    const b = await request(app).post('/api/auth/register').send({
      name: 'After Reconcile B',
      email: 'reconcile_b@example.com',
      password: 'password123',
    });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
  });

  it('should abort reconciliation and preserve legacy index if duplicate non-empty usernames exist', async () => {
    const { reconcileUserIndexes } = await import('../../models/User.js');
    for (const idxName of ['username_1', 'username_partial_unique']) {
      try {
        await User.collection.dropIndex(idxName);
      } catch {
        // ignore if absent
      }
    }
    // Simulate a legacy non-unique or corrupted index with duplicate string usernames
    await User.collection.createIndex({ username: 1 }, { name: 'username_1' });
    await User.collection.insertMany([
      { name: 'Dup 1', email: 'dup_u1@example.com', username: 'same_handle', role: 'USER', status: 'active' },
      { name: 'Dup 2', email: 'dup_u2@example.com', username: 'same_handle', role: 'USER', status: 'active' },
    ]);

    const result = await reconcileUserIndexes();
    expect(result.status).toBe('aborted');
    expect(result.reason).toBe('duplicate_usernames');

    // Legacy index must be preserved
    const indexes = await User.collection.indexes();
    expect(indexes.find((i) => i.name === 'username_1')).toBeDefined();
    expect(indexes.find((i) => i.name === 'username_partial_unique')).toBeUndefined();
  });

  it('should preserve legacy index if new partial index creation fails', async () => {
    const { reconcileUserIndexes } = await import('../../models/User.js');
    for (const idxName of ['username_1', 'username_partial_unique']) {
      try {
        await User.collection.dropIndex(idxName);
      } catch {
        // ignore if absent
      }
    }
    await User.collection.createIndex({ username: 1 }, { unique: true, name: 'username_1' });

    const createSpy = vi
      .spyOn(User.collection, 'createIndex')
      .mockRejectedValueOnce(new Error('Simulated index build failure'));
    const dropSpy = vi.spyOn(User.collection, 'dropIndex');

    try {
      const result = await reconcileUserIndexes();
      expect(result.status).toBe('failed');
      expect(result.reason).toBe('create_index_failed');
      expect(dropSpy).not.toHaveBeenCalled();

      const indexes = await User.collection.indexes();
      expect(indexes.find((i) => i.name === 'username_1')).toBeDefined();
    } finally {
      createSpy.mockRestore();
      dropSpy.mockRestore();
    }
  });
});
