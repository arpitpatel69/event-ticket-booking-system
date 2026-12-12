import type { NextFunction, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError.js';
import type { AuthenticatedRequest, AuthPayload } from '../types/models.js';

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'dev-super-secret-change-in-production';
}

export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError('Missing or malformed Authorization header.'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new UnauthorizedError('Authentication token is required.'));
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthPayload;
    req.user = decoded;
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired authentication token.'));
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required.'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new ForbiddenError('Admin privileges are required for this action.'));
    return;
  }
  next();
}
