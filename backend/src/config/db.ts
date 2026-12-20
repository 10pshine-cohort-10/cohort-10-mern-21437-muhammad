import fs from 'node:fs';
import mysql from 'mysql2/promise';
import type { ConnectionOptions, Pool } from 'mysql2/promise';
import env from './env';

/**
 * Connection settings shared by the pool and the migration script.
 * MySQL 8 logs in with caching_sha2_password, which needs either TLS or a
 * trusted server key. DB_SSL_CA turns TLS on and verifies the server against that CA.
 */
export function connectionOptions(): ConnectionOptions {
  return {
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    ssl: env.db.sslCa ? { ca: fs.readFileSync(env.db.sslCa) } : undefined,
  };
}

let pool: Pool | undefined;

/** The pool is created on first use so importing the app never opens a connection. */
export function getPool(): Pool {
  if (!pool) {
    pool = mysql.createPool({
      ...connectionOptions(),
      database: env.db.database,
      waitForConnections: true,
      connectionLimit: 10,
      charset: 'utf8mb4',
      timezone: 'Z',
    });
    // keep TIMESTAMP columns in UTC no matter what the server's own zone is
    pool.pool.on('connection', (connection) => {
      connection.query("SET time_zone = '+00:00'");
    });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}
