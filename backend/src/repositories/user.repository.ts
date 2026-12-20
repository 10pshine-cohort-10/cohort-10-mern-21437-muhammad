import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { ProfileStats, UserRecord } from '../types/domain';
import AppError from '../utils/AppError';

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: number): Promise<UserRecord | null>;
  create(user: NewUser): Promise<UserRecord>;
  updateProfile(id: number, profile: { name: string; email: string }): Promise<UserRecord | null>;
  bumpTokenVersion(id: number): Promise<void>;
  getStats(id: number): Promise<ProfileStats>;
}

interface UserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  token_version: number;
  created_at: Date;
}

const USER_COLUMNS = 'id, name, email, password_hash, token_version, created_at';

function toUser(row: UserRow): UserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    tokenVersion: row.token_version,
    createdAt: row.created_at,
  };
}

export default class MysqlUserRepository implements UserRepository {
  constructor(private readonly pool: Pool) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const [rows] = await this.pool.query<UserRow[]>(`SELECT ${USER_COLUMNS} FROM users WHERE email = ? LIMIT 1`, [email]);
    return rows.length ? toUser(rows[0]) : null;
  }

  async findById(id: number): Promise<UserRecord | null> {
    const [rows] = await this.pool.query<UserRow[]>(`SELECT ${USER_COLUMNS} FROM users WHERE id = ? LIMIT 1`, [id]);
    return rows.length ? toUser(rows[0]) : null;
  }

  async create(user: NewUser): Promise<UserRecord> {
    try {
      const [result] = await this.pool.query<ResultSetHeader>(
        'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
        [user.name, user.email, user.passwordHash],
      );
      const created = await this.findById(result.insertId);
      if (!created) throw new Error('User was inserted but could not be read back');
      return created;
    } catch (err) {
      // the unique index is the real guard, a pre-check would race with a second signup
      if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw AppError.conflict('An account with this email already exists', [
          { field: 'email', message: 'This email is already registered' },
        ]);
      }
      throw err;
    }
  }

  async updateProfile(id: number, profile: { name: string; email: string }): Promise<UserRecord | null> {
    try {
      await this.pool.query('UPDATE users SET name = ?, email = ? WHERE id = ?', [profile.name, profile.email, id]);
    } catch (err) {
      if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw AppError.conflict('An account with this email already exists', [
          { field: 'email', message: 'This email is already registered' },
        ]);
      }
      throw err;
    }
    return this.findById(id);
  }

  async bumpTokenVersion(id: number): Promise<void> {
    await this.pool.query('UPDATE users SET token_version = token_version + 1 WHERE id = ?', [id]);
  }

  async getStats(id: number): Promise<ProfileStats> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT
         (SELECT COUNT(*) FROM notes WHERE user_id = ?) AS totalNotes,
         (SELECT COUNT(*) FROM notes WHERE user_id = ? AND is_pinned = 1) AS pinnedNotes,
         (SELECT COUNT(DISTINCT nt.tag_id)
            FROM note_tags nt JOIN notes n ON n.id = nt.note_id
           WHERE n.user_id = ?) AS tags`,
      [id, id, id],
    );
    const row = rows[0];
    return {
      totalNotes: Number(row.totalNotes),
      pinnedNotes: Number(row.pinnedNotes),
      tags: Number(row.tags),
    };
  }
}
