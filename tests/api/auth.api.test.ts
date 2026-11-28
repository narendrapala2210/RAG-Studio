import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../src/app';

describe('API Contract: /api/auth Endpoints', () => {
  const timestamp = Date.now();
  const testUser = {
    username: `api_user_${timestamp}`,
    email: `api_${timestamp}@narvex.com`,
    password: 'Password123!',
    displayName: 'API Test User',
  };

  it('should reject registration with invalid fields (Zod validation)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'ab', email: 'not-an-email', password: '123' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it('should successfully register a new user and set auth cookie + return user/token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(testUser);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.username).toBe(testUser.username);
    expect(res.body.token).toBeDefined();
  });

  it('should reject registration if username or email already exists (HTTP 409)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(testUser);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already (exists|in use|taken)/i);
  });

  it('should successfully login with valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        identifier: testUser.username,
        password: testUser.password,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.username).toBe(testUser.username);
  });

  it('should reject login with wrong password (HTTP 401)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        identifier: testUser.username,
        password: 'WrongPassword!',
      });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/Invalid (credentials|username|password)/i);
  });

  it('should fetch profile with Bearer token on GET /api/auth/me', async () => {
    // 1. Login to get token
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        identifier: testUser.username,
        password: testUser.password,
      });
    const token = loginRes.body.token;

    // 2. Access /me
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.username).toBe(testUser.username);
    expect(meRes.body.user.email).toBe(testUser.email);
  });
});
