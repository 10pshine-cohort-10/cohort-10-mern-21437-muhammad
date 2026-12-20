import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import env from '../config/env';
import { connectionOptions } from '../config/db';
import logger from '../config/logger';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../db/migrations');

/** Splits a migration file into statements. The files hold plain DDL, so a semicolon always ends one. */
export function splitStatements(sql: string): string[] {
  return sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function run(): Promise<void> {
  // connect without a database first so the very first run can create it
  const admin = await mysql.createConnection(connectionOptions());

  try {
    const dbName = admin.escapeId(env.db.database);
    await admin.query(`CREATE DATABASE IF NOT EXISTS ${dbName} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await admin.query(`USE ${dbName}`);
    await admin.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name VARCHAR(255) NOT NULL PRIMARY KEY,
         applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
       ) ENGINE=InnoDB`,
    );

    const [rows] = await admin.query('SELECT name FROM schema_migrations');
    const applied = new Set((rows as { name: string }[]).map((row) => row.name));

    const files = (await fs.readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).sort();
    let appliedCount = 0;

    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
      for (const statement of splitStatements(sql)) {
        await admin.query(statement);
      }
      await admin.query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
      logger.info(`Applied migration ${file}`);
      appliedCount += 1;
    }

    logger.info(appliedCount === 0 ? 'Database is up to date' : `Applied ${appliedCount} migration(s)`);
  } finally {
    await admin.end();
  }
}

if (require.main === module) {
  run().catch((err: unknown) => {
    logger.error({ err }, 'Migration failed');
    process.exit(1);
  });
}
