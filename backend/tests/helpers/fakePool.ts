import type { Pool } from 'mysql2/promise';

export interface RecordedCall {
  sql: string;
  params: unknown[];
}

type Reply = unknown | Error;

/**
 * A scripted pool: each query() returns the next queued reply, and every call
 * is recorded so tests can assert on the SQL and its parameters.
 */
export function fakePool(replies: Reply[]) {
  const calls: RecordedCall[] = [];
  const events: string[] = [];
  const queue = [...replies];

  const run = async (sql: string, params: unknown[] = []) => {
    calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    const next = queue.shift();
    if (next instanceof Error) throw next;
    return [next ?? [], []];
  };

  const connection = {
    query: run,
    beginTransaction: async () => void events.push('begin'),
    commit: async () => void events.push('commit'),
    rollback: async () => void events.push('rollback'),
    release: () => void events.push('release'),
  };

  const pool = { query: run, getConnection: async () => connection } as unknown as Pool;
  return { pool, calls, events };
}

export function insertResult(insertId: number, affectedRows = 1) {
  return { insertId, affectedRows };
}
