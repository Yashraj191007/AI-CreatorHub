import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { app } from '../../app.js';
import { connectTestDB, closeTestDB, clearTestDB } from '../setup.js';
import { User } from '../../models/User.js';

let authToken: string;

beforeAll(async () => {
  await connectTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  
  // Register a user to get a valid token
  const res = await request(app).post('/api/auth/register').send({
    name: 'Content Creator',
    email: 'creator@example.com',
    password: 'password123'
  });
  authToken = res.body.token;
});

describe('Content API Endpoints', () => {
  it('should reject unauthenticated requests to GET /api/content', async () => {
    const res = await request(app).get('/api/content');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('should allow authenticated GET /api/content', async () => {
    const res = await request(app)
      .get('/api/content')
      .set('Authorization', `Bearer ${authToken}`);
    
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.contents).toBeInstanceOf(Array);
  });

  it('should create new content successfully', async () => {
    const res = await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'New Integration Test Post',
        body: 'Testing content creation.',
        category: 'Blog Post',
        status: 'draft'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.content.title).toBe('New Integration Test Post');
  });

  it('should fail creation with invalid data (Zod validation)', async () => {
    const res = await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: '', // Invalid empty title
        body: 'Testing validation.'
      });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('Validation Error');
  });

  it('should retrieve a single content item by ID (READ)', async () => {
    const createRes = await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Single Content Item',
        body: 'Body for single item lookup.',
        category: 'Social Media',
        status: 'draft'
      });

    const contentId = createRes.body.content._id;

    const getRes = await request(app)
      .get(`/api/content/${contentId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.success).toBe(true);
    expect(getRes.body.content._id).toBe(contentId);
    expect(getRes.body.content.title).toBe('Single Content Item');
  });

  it('should update an existing content item by ID (UPDATE)', async () => {
    const createRes = await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Original Title',
        body: 'Original Body',
        category: 'Blog Post',
        status: 'draft'
      });

    const contentId = createRes.body.content._id;

    const updateRes = await request(app)
      .put(`/api/content/${contentId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Updated Title',
        status: 'published'
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.success).toBe(true);
    expect(updateRes.body.content.title).toBe('Updated Title');
    expect(updateRes.body.content.status).toBe('published');
    expect(updateRes.body.content.publishedAt).toBeDefined();
  });

  it('should delete a content item by ID and confirm deletion (DELETE)', async () => {
    const createRes = await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Item To Be Deleted',
        body: 'Body to delete',
        category: 'Newsletter',
        status: 'draft'
      });

    const contentId = createRes.body.content._id;

    const deleteRes = await request(app)
      .delete(`/api/content/${contentId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);
    expect(deleteRes.body.message).toBe('Content deleted successfully');

    // Confirm deletion with subsequent lookup
    const lookupRes = await request(app)
      .get(`/api/content/${contentId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(lookupRes.status).toBe(404);
    expect(lookupRes.body.success).toBe(false);
  });

  it('should prevent another user from updating or deleting content they do not own', async () => {
    const createRes = await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Owner Protected Post',
        body: 'Private content body',
        category: 'Blog Post',
        status: 'draft',
      });

    const contentId = createRes.body.content._id;

    const otherUserRes = await request(app).post('/api/auth/register').send({
      name: 'Other Creator',
      email: 'othercreator@example.com',
      password: 'password123',
    });
    const otherToken = otherUserRes.body.token;

    const updateRes = await request(app)
      .put(`/api/content/${contentId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ title: 'Hijacked Title' });
    expect([403, 404]).toContain(updateRes.status);

    const deleteRes = await request(app)
      .delete(`/api/content/${contentId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect([403, 404]).toContain(deleteRes.status);
  });

  it('should escape regex metacharacters in search query without crashing', async () => {
    await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Special [Bracket] (Paren) .* \\Slash Post',
        body: 'Body text',
        category: 'Blog Post',
        status: 'published',
      });

    for (const term of ['[', '(', '.*', '\\', '[Bracket]']) {
      const res = await request(app)
        .get('/api/content')
        .query({ search: term })
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.contents.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('should reject MongoDB operator injection and array/object query parameters with 400', async () => {
    const opRes = await request(app)
      .get('/api/content?status[$ne]=published')
      .set('Authorization', `Bearer ${authToken}`);
    expect(opRes.status).toBe(400);
    expect(opRes.body.success).toBe(false);

    const catOpRes = await request(app)
      .get('/api/content?category[$gt]=')
      .set('Authorization', `Bearer ${authToken}`);
    expect(catOpRes.status).toBe(400);
    expect(catOpRes.body.success).toBe(false);

    const arrRes = await request(app)
      .get('/api/content?category=Social%20Media&category=Blog%20Post')
      .set('Authorization', `Bearer ${authToken}`);
    expect(arrRes.status).toBe(400);
    expect(arrRes.body.success).toBe(false);
  });

  it('should support normal search, filtering, sorting, and pagination', async () => {
    await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Alpha Post', body: 'First', category: 'Social Media', status: 'draft' });
    await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Beta Post', body: 'Second', category: 'Blog Post', status: 'published' });
    await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Gamma Post', body: 'Third', category: 'Blog Post', status: 'published' });

    const filtered = await request(app)
      .get('/api/content')
      .query({ category: 'Blog Post', status: 'published', page: '1', limit: '1' })
      .set('Authorization', `Bearer ${authToken}`);

    expect(filtered.status).toBe(200);
    expect(filtered.body.contents.length).toBe(1);
    expect(filtered.body.pagination.total).toBe(2);
    expect(filtered.body.pagination.totalPages).toBe(2);
    expect(filtered.body.contents[0].title).toBe('Gamma Post');
  });

  it('should prevent User A from reading User B content via GET /api/content/:id or GET /api/content', async () => {
    const userBCreate = await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'User B Secret Draft',
        body: 'Only User B should see this',
        category: 'Blog Post',
        status: 'draft',
      });
    const userBContentId = userBCreate.body.content._id;

    const userAReg = await request(app).post('/api/auth/register').send({
      name: 'User A',
      email: 'usera_read@example.com',
      password: 'password123',
    });
    const userAToken = userAReg.body.token;

    await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        title: 'User A Own Post',
        body: 'User A body',
        category: 'Social Media',
        status: 'published',
      });

    const getByIdRes = await request(app)
      .get(`/api/content/${userBContentId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(getByIdRes.status).toBe(404);
    expect(getByIdRes.body.success).toBe(false);

    const listRes = await request(app)
      .get('/api/content')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.contents.length).toBe(1);
    expect(listRes.body.contents[0].title).toBe('User A Own Post');
  });

  it('should preserve search and category/status filters across pagination pages', async () => {
    for (const title of ['Match Alpha', 'Match Beta', 'Match Gamma']) {
      await request(app)
        .post('/api/content')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title,
          body: 'Filtered body',
          category: 'Newsletter',
          status: 'published',
        });
    }
    await request(app)
      .post('/api/content')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Match Draft Excluded',
        body: 'Filtered body',
        category: 'Newsletter',
        status: 'draft',
      });

    const page1 = await request(app)
      .get('/api/content')
      .query({ search: 'Match', category: 'Newsletter', status: 'published', page: '1', limit: '2' })
      .set('Authorization', `Bearer ${authToken}`);
    expect(page1.status).toBe(200);
    expect(page1.body.contents.length).toBe(2);
    expect(page1.body.pagination.total).toBe(3);
    expect(page1.body.pagination.totalPages).toBe(2);

    const page2 = await request(app)
      .get('/api/content')
      .query({ search: 'Match', category: 'Newsletter', status: 'published', page: '2', limit: '2' })
      .set('Authorization', `Bearer ${authToken}`);
    expect(page2.status).toBe(200);
    expect(page2.body.contents.length).toBe(1);
    expect(page2.body.pagination.page).toBe(2);
    expect(page2.body.pagination.total).toBe(3);
  });
});
