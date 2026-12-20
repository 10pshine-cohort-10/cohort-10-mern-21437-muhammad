import type { RowDataPacket } from 'mysql2/promise';
import { closePool, getPool } from '../config/db';
import logger from '../config/logger';
import MysqlNoteRepository from '../repositories/note.repository';
import { sanitizeNoteHtml, toPlainText } from '../utils/sanitize';
import { sampleNotes } from './sampleNotes';

/** Usage: npm run seed -- you@example.com   (the email can be left out if there is only one account) */
async function run(): Promise<void> {
  const pool = getPool();
  const email = process.argv[2]?.trim().toLowerCase();

  const [users] = email
    ? await pool.query<RowDataPacket[]>('SELECT id, email FROM users WHERE email = ?', [email])
    : await pool.query<RowDataPacket[]>('SELECT id, email FROM users ORDER BY id LIMIT 2');
  if (users.length !== 1) {
    throw new Error(email ? `No account found for ${email}` : 'Pass the account email: npm run seed -- you@example.com');
  }
  const userId = users[0].id as number;

  // skip titles the account already has, so running it twice does not duplicate notes
  const [existing] = await pool.query<RowDataPacket[]>('SELECT title FROM notes WHERE user_id = ?', [userId]);
  const have = new Set(existing.map((row) => row.title as string));
  const fresh = sampleNotes
    .filter((note) => !have.has(note.title))
    .map((note) => {
      const content = sanitizeNoteHtml(note.content);
      return { ...note, content, contentText: toPlainText(content) };
    });

  const added = fresh.length ? await new MysqlNoteRepository(pool).createMany(userId, fresh) : 0;
  logger.info({ userId, added }, 'Sample notes added');
}

run()
  .catch((err: unknown) => {
    logger.error({ err }, 'Seeding failed');
    process.exitCode = 1;
  })
  .finally(() => closePool());
