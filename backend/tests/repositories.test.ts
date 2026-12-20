import { expect } from 'chai';
import MysqlNoteRepository, { escapeLike } from '../src/repositories/note.repository';
import MysqlUserRepository from '../src/repositories/user.repository';
import type { NoteInput } from '../src/types/domain';
import { fakePool, insertResult } from './helpers/fakePool';

const input: NoteInput = { title: 'T', content: '<p>x</p>', contentText: 'x', isPinned: true, tags: ['a', 'b'] };
const noteRow = { id: 7, title: 'T', content: '<p>x</p>', is_pinned: 1, created_at: new Date('2026-01-01T00:00:00Z'), updated_at: new Date('2026-01-02T00:00:00Z') };

describe('MysqlUserRepository', () => {
  it('maps a row to a user record', async () => {
    const { pool, calls } = fakePool([[{ id: 3, name: 'A', email: 'a@x.com', password_hash: 'h', token_version: 2, created_at: new Date('2026-01-01T00:00:00Z') }]]);
    const user = await new MysqlUserRepository(pool).findByEmail('a@x.com');

    expect(user).to.deep.include({ id: 3, passwordHash: 'h', tokenVersion: 2 });
    expect(calls[0].params).to.deep.equal(['a@x.com']);
    expect(calls[0].sql).to.contain('WHERE email = ?');
  });

  it('returns null when nothing matches', async () => {
    const { pool } = fakePool([[]]);
    expect(await new MysqlUserRepository(pool).findById(1)).to.equal(null);
  });

  it('turns a duplicate key error into a 409 on the email field', async () => {
    const duplicate = Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' });
    const { pool } = fakePool([duplicate]);

    let caught: { statusCode?: number; details?: { field: string }[] } | undefined;
    await new MysqlUserRepository(pool).create({ name: 'A', email: 'a@x.com', passwordHash: 'h' }).catch((err) => (caught = err));
    expect(caught?.statusCode).to.equal(409);
    expect(caught?.details?.[0].field).to.equal('email');
  });

  it('lets other database errors through untouched', async () => {
    const down = Object.assign(new Error('connection lost'), { code: 'PROTOCOL_CONNECTION_LOST' });
    const { pool } = fakePool([down]);
    let caught: Error | undefined;
    await new MysqlUserRepository(pool).create({ name: 'A', email: 'a@x.com', passwordHash: 'h' }).catch((err) => (caught = err));
    expect(caught).to.equal(down);
  });

  it('reads stats as numbers', async () => {
    const { pool } = fakePool([[{ totalNotes: '4', pinnedNotes: '1', tags: '2' }]]);
    expect(await new MysqlUserRepository(pool).getStats(1)).to.deep.equal({ totalNotes: 4, pinnedNotes: 1, tags: 2 });
  });
});

describe('MysqlNoteRepository', () => {
  it('always scopes list queries to the user and parameterises filters', async () => {
    const { pool, calls } = fakePool([[], []]);
    await new MysqlNoteRepository(pool).list(9, { search: "50%_'; DROP TABLE notes;--", tag: 'work', pinned: true });

    const [{ sql, params }] = calls;
    expect(sql).to.contain('n.user_id = ?');
    expect(sql).to.not.contain('DROP TABLE');
    expect(params[0]).to.equal(9);
    expect(params[1]).to.equal("%50\\%\\_'; DROP TABLE notes;--%");
    expect(params).to.include.members(['work', 1]);
  });

  it('attaches tags to the notes it returns', async () => {
    const { pool } = fakePool([[noteRow], [{ noteId: 7, name: 'a' }, { noteId: 7, name: 'b' }]]);
    const [note] = await new MysqlNoteRepository(pool).list(1, {});
    expect(note).to.deep.equal({
      id: 7, title: 'T', content: '<p>x</p>', isPinned: true, tags: ['a', 'b'],
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z',
    });
  });

  it('creates a note and its tags in one committed transaction', async () => {
    const { pool, calls, events } = fakePool([insertResult(7), [], [], [{ id: 1 }, { id: 2 }], [], [noteRow], []]);
    const created = await new MysqlNoteRepository(pool).create(5, input);

    expect(created.id).to.equal(7);
    expect(events).to.deep.equal(['begin', 'commit', 'release']);
    expect(calls[0].params).to.deep.equal([5, 'T', '<p>x</p>', 'x', 1]);
    expect(calls.some((c) => c.sql.startsWith('INSERT INTO note_tags'))).to.equal(true);
  });

  it('rolls back and releases the connection when a write fails', async () => {
    const { pool, events } = fakePool([new Error('disk full')]);
    let caught: Error | undefined;
    await new MysqlNoteRepository(pool).create(5, input).catch((err) => (caught = err));

    expect(caught?.message).to.equal('disk full');
    expect(events).to.deep.equal(['begin', 'rollback', 'release']);
  });

  it('does not update a note the user does not own', async () => {
    const { pool, calls, events } = fakePool([[]]);
    expect(await new MysqlNoteRepository(pool).update(5, 7, input)).to.equal(null);

    expect(calls).to.have.length(1);
    expect(calls[0].sql).to.contain('user_id = ?');
    expect(events).to.deep.equal(['begin', 'commit', 'release']);
  });

  it('reports whether a delete removed anything for that user', async () => {
    const hit = fakePool([insertResult(0, 1)]);
    const miss = fakePool([insertResult(0, 0)]);
    expect(await new MysqlNoteRepository(hit.pool).remove(5, 7)).to.equal(true);
    expect(await new MysqlNoteRepository(miss.pool).remove(5, 7)).to.equal(false);
    expect(hit.calls[0].params).to.deep.equal([7, 5]);
  });
});

describe('escapeLike', () => {
  it('escapes wildcard and escape characters', () => {
    expect(escapeLike('100%_done\\')).to.equal('100\\%\\_done\\\\');
  });
});
