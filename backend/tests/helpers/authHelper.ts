import request from 'supertest';
import type { Express } from 'express';

export async function registerUserAndGetToken(
  app: Express,
  overrides: { name?: string; email?: string; password?: string; isAdmin?: boolean } = {}
): Promise<{ token: string; userId: string; email: string }> {
  const email = overrides.email ?? `user-${Math.random().toString(36).slice(2)}@example.com`;
  const res = await request(app).post('/api/auth/register').send({
    name: overrides.name ?? 'Test User',
    email,
    password: overrides.password ?? 'Password123!',
    ...(overrides.isAdmin ? { adminCode: process.env.ADMIN_INVITE_CODE } : {})
  });

  if (res.status !== 201) {
    throw new Error(`Failed to register test user: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return {
    token: res.body.token,
    userId: res.body.user.id,
    email: res.body.user.email
  };
}

export function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

export function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}
