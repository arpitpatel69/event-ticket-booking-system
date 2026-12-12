import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ConflictError, UnauthorizedError, ValidationError } from '../errors/AppError.js';
import type { UserRepository } from '../repositories/userRepository.js';
import type { AuthPayload, PublicUser, User, UserRole } from '../types/models.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface RegisterInput {
  name?: unknown;
  email?: unknown;
  password?: unknown;
  adminCode?: unknown;
}

export interface LoginInput {
  email?: unknown;
  password?: unknown;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'dev-super-secret-change-in-production';
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  };
}

export class AuthService {
  constructor(private readonly userRepo: UserRepository) {}

  async register(input: RegisterInput): Promise<AuthResponse> {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!name || name.length < 2) {
      throw new ValidationError('Name must be at least 2 characters long.');
    }
    if (!EMAIL_REGEX.test(email)) {
      throw new ValidationError('A valid email address is required.');
    }
    if (password.length < 6) {
      throw new ValidationError('Password must be at least 6 characters long.');
    }

    const existing = this.userRepo.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists.');
    }

    const configuredAdminCode = process.env.ADMIN_INVITE_CODE;
    const role: UserRole =
      configuredAdminCode &&
      typeof input.adminCode === 'string' &&
      input.adminCode === configuredAdminCode
        ? 'admin'
        : 'user';

    const passwordHash = await bcrypt.hash(password, 10);
    const user: User = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      role,
      createdAt: new Date().toISOString()
    };

    this.userRepo.create(user);
    return this.buildAuthResponse(user);
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!email || !password) {
      throw new ValidationError('Email and password are required.');
    }

    const user = this.userRepo.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    return this.buildAuthResponse(user);
  }

  private buildAuthResponse(user: User): AuthResponse {
    const payload: AuthPayload = {
      userId: user.id,
      email: user.email,
      role: user.role
    };
    const token = jwt.sign(payload, getJwtSecret(), { expiresIn: '24h' });
    return {
      token,
      user: toPublicUser(user)
    };
  }
}
