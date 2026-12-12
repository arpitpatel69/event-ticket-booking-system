import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTempDbPath } from './helpers/testDb.js';

describe('Authentication API', () => {
  let dbPath: string;
  let cleanup: () => void;
  let app: ReturnType<typeof createApp>['app'];
  let closeDb: () => void;

  beforeEach(() => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    process.env.ADMIN_INVITE_CODE = 'SECRET_ADMIN_CODE';
    const temp = createTempDbPath();
    dbPath = temp.dbPath;
    cleanup = temp.cleanup;
    const created = createApp(dbPath);
    app = created.app;
    closeDb = created.close;
  });

  afterEach(() => {
    closeDb();
    cleanup();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new standard user and returns a JWT token', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'Password123!'
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user'
      });
      expect(res.body.user.id).toBeTypeOf('string');
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('prevents privilege escalation when role=admin is passed without valid adminCode', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password123!',
        role: 'admin'
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('user');
    });

    it('registers an admin user when valid adminCode is supplied', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'Password123!',
        adminCode: 'SECRET_ADMIN_CODE'
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('admin');
    });

    it('rejects duplicate email registration (case-insensitive)', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!'
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'Password123!'
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/email/i);
    });

    it('rejects invalid input (missing name, invalid email, short password)', async () => {
      const res1 = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'alice@example.com',
        password: 'Password123!'
      });
      expect(res1.status).toBe(400);

      const res2 = await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'not-an-email',
        password: 'Password123!'
      });
      expect(res2.status).toBe(400);

      const res3 = await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: '123'
      });
      expect(res3.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'MySecretPassword'
      });
    });

    it('logs in a registered user and returns a valid JWT token', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'MySecretPassword'
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toMatchObject({
        name: 'Bob Smith',
        email: 'bob@example.com',
        role: 'user'
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects incorrect password with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword'
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toBeTypeOf('string');
    });

    it('rejects unknown email with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'MySecretPassword'
      });

      expect(res.status).toBe(401);
    });

    it('rejects missing credentials with 400', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com'
      });

      expect(res.status).toBe(400);
    });
  });

  describe('JWT protection on protected endpoints', () => {
    it('rejects unauthenticated requests to /api/events with 401', async () => {
      const res = await request(app).get('/api/events');
      expect(res.status).toBe(401);
    });

    it('rejects malformed Bearer tokens with 401', async () => {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(res.status).toBe(401);
    });
  });
});
