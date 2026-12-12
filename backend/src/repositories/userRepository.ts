import type { DatabaseSync } from 'node:sqlite';
import type { User, UserRole } from '../types/models.js';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at
  };
}

export class UserRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(user: User): User {
    const stmt = this.db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(user.id, user.name, user.email, user.passwordHash, user.role, user.createdAt);
    return user;
  }

  findByEmail(email: string): User | null {
    const stmt = this.db.prepare(`
      SELECT id, name, email, password_hash, role, created_at
      FROM users
      WHERE email = ? COLLATE NOCASE
    `);
    const row = stmt.get(email) as UserRow | undefined;
    return row ? mapUserRow(row) : null;
  }

  findById(id: string): User | null {
    const stmt = this.db.prepare(`
      SELECT id, name, email, password_hash, role, created_at
      FROM users
      WHERE id = ?
    `);
    const row = stmt.get(id) as UserRow | undefined;
    return row ? mapUserRow(row) : null;
  }
}
