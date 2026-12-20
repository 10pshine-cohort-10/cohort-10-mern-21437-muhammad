import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { Note, NoteFilters, NoteInput, TagCount } from '../types/domain';

export interface NoteRepository {
  list(userId: number, filters: NoteFilters): Promise<Note[]>;
  findById(userId: number, id: number): Promise<Note | null>;
  create(userId: number, input: NoteInput): Promise<Note>;
  update(userId: number, id: number, input: NoteInput): Promise<Note | null>;
  remove(userId: number, id: number): Promise<boolean>;
  createMany(userId: number, inputs: NoteInput[]): Promise<number>;
  tagCounts(userId: number): Promise<TagCount[]>;
}

interface NoteRow extends RowDataPacket {
  id: number;
  title: string;
  content: string;
  is_pinned: number;
  created_at: Date;
  updated_at: Date;
}

const NOTE_COLUMNS = 'n.id, n.title, n.content, n.is_pinned, n.created_at, n.updated_at';

/** Escapes LIKE wildcards so a search for "100%" matches the text and not everything. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function toNote(row: NoteRow, tags: string[]): Note {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    isPinned: row.is_pinned === 1,
    tags,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export default class MysqlNoteRepository implements NoteRepository {
  constructor(private readonly pool: Pool) {}

  async list(userId: number, filters: NoteFilters): Promise<Note[]> {
    const where = ['n.user_id = ?'];
    const params: (string | number)[] = [userId];

    if (filters.search) {
      const pattern = `%${escapeLike(filters.search)}%`;
      where.push('(n.title LIKE ? OR n.content_text LIKE ?)');
      params.push(pattern, pattern);
    }
    if (filters.tag) {
      where.push(
        `EXISTS (SELECT 1 FROM note_tags nt JOIN tags t ON t.id = nt.tag_id
                  WHERE nt.note_id = n.id AND t.name = ?)`,
      );
      params.push(filters.tag);
    }
    if (filters.pinned !== undefined) {
      where.push('n.is_pinned = ?');
      params.push(filters.pinned ? 1 : 0);
    }

    const [rows] = await this.pool.query<NoteRow[]>(
      `SELECT ${NOTE_COLUMNS} FROM notes n
        WHERE ${where.join(' AND ')}
        ORDER BY n.is_pinned DESC, n.updated_at DESC, n.id DESC`,
      params,
    );
    const tagsByNote = await this.loadTags(rows.map((row) => row.id));
    return rows.map((row) => toNote(row, tagsByNote.get(row.id) ?? []));
  }

  async findById(userId: number, id: number): Promise<Note | null> {
    const [rows] = await this.pool.query<NoteRow[]>(
      `SELECT ${NOTE_COLUMNS} FROM notes n WHERE n.id = ? AND n.user_id = ? LIMIT 1`,
      [id, userId],
    );
    if (!rows.length) return null;
    const tagsByNote = await this.loadTags([id]);
    return toNote(rows[0], tagsByNote.get(id) ?? []);
  }

  async create(userId: number, input: NoteInput): Promise<Note> {
    const noteId = await this.inTransaction(async (conn) => this.insertNote(conn, userId, input));
    const created = await this.findById(userId, noteId);
    if (!created) throw new Error('Note was inserted but could not be read back');
    return created;
  }

  async createMany(userId: number, inputs: NoteInput[]): Promise<number> {
    await this.inTransaction(async (conn) => {
      for (const input of inputs) {
        await this.insertNote(conn, userId, input);
      }
    });
    return inputs.length;
  }

  async update(userId: number, id: number, input: NoteInput): Promise<Note | null> {
    const found = await this.inTransaction(async (conn) => {
      // the owner check and the write share one transaction, so a note can't change hands in between
      const [owned] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM notes WHERE id = ? AND user_id = ? FOR UPDATE',
        [id, userId],
      );
      if (!owned.length) return false;

      await conn.query(
        `UPDATE notes
            SET title = ?, content = ?, content_text = ?, is_pinned = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND user_id = ?`,
        [input.title, input.content, input.contentText, input.isPinned ? 1 : 0, id, userId],
      );
      await this.replaceTags(conn, userId, id, input.tags);
      return true;
    });
    return found ? this.findById(userId, id) : null;
  }

  async remove(userId: number, id: number): Promise<boolean> {
    const [result] = await this.pool.query<ResultSetHeader>('DELETE FROM notes WHERE id = ? AND user_id = ?', [id, userId]);
    return result.affectedRows > 0;
  }

  async tagCounts(userId: number): Promise<TagCount[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT t.name AS name, COUNT(*) AS count
         FROM tags t JOIN note_tags nt ON nt.tag_id = t.id
        WHERE t.user_id = ?
        GROUP BY t.id, t.name
        ORDER BY count DESC, t.name ASC`,
      [userId],
    );
    return rows.map((row) => ({ name: row.name as string, count: Number(row.count) }));
  }

  private async insertNote(conn: PoolConnection, userId: number, input: NoteInput): Promise<number> {
    const [result] = await conn.query<ResultSetHeader>(
      'INSERT INTO notes (user_id, title, content, content_text, is_pinned) VALUES (?, ?, ?, ?, ?)',
      [userId, input.title, input.content, input.contentText, input.isPinned ? 1 : 0],
    );
    await this.replaceTags(conn, userId, result.insertId, input.tags);
    return result.insertId;
  }

  private async replaceTags(conn: PoolConnection, userId: number, noteId: number, tags: string[]): Promise<void> {
    await conn.query('DELETE FROM note_tags WHERE note_id = ?', [noteId]);
    if (!tags.length) return;

    await conn.query('INSERT IGNORE INTO tags (user_id, name) VALUES ?', [tags.map((name) => [userId, name])]);
    const [tagRows] = await conn.query<RowDataPacket[]>('SELECT id FROM tags WHERE user_id = ? AND name IN (?)', [userId, tags]);
    await conn.query('INSERT INTO note_tags (note_id, tag_id) VALUES ?', [tagRows.map((row) => [noteId, row.id as number])]);
  }

  private async loadTags(noteIds: number[]): Promise<Map<number, string[]>> {
    const byNote = new Map<number, string[]>();
    if (!noteIds.length) return byNote;

    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT nt.note_id AS noteId, t.name AS name
         FROM note_tags nt JOIN tags t ON t.id = nt.tag_id
        WHERE nt.note_id IN (?)
        ORDER BY t.name ASC`,
      [noteIds],
    );
    for (const row of rows) {
      const list = byNote.get(row.noteId as number) ?? [];
      list.push(row.name as string);
      byNote.set(row.noteId as number, list);
    }
    return byNote;
  }

  private async inTransaction<T>(work: (conn: PoolConnection) => Promise<T>): Promise<T> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await work(conn);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }
}
