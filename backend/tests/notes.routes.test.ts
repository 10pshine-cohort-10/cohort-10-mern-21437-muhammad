import { expect } from 'chai';
import request from 'supertest';
import { buildTestApp, signUp } from './helpers/testApp';

describe('notes API', () => {
  it('requires authentication on every route', async () => {
    const { app } = buildTestApp();
    for (const [method, path] of [
      ['get', '/api/notes'],
      ['post', '/api/notes'],
      ['get', '/api/notes/1'],
      ['put', '/api/notes/1'],
      ['delete', '/api/notes/1'],
      ['get', '/api/notes/export'],
      ['get', '/api/tags'],
    ] as const) {
      const res = await request(app)[method](path);
      expect(res.status, `${method} ${path}`).to.equal(401);
    }
  });

  it('creates, reads, updates and deletes a note', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);

    const created = await request(app).post('/api/notes').set(auth).send({ title: '  Groceries ', content: '<p>milk</p>', tags: ['Home', 'home', 'errands'] });
    expect(created.status).to.equal(201);
    expect(created.body).to.include({ title: 'Groceries', content: '<p>milk</p>', isPinned: false });
    expect(created.body.tags).to.have.members(['home', 'errands']);

    const id = created.body.id;
    const fetched = await request(app).get(`/api/notes/${id}`).set(auth);
    expect(fetched.status).to.equal(200);
    expect(fetched.body.id).to.equal(id);

    const updated = await request(app).put(`/api/notes/${id}`).set(auth).send({ title: 'Groceries v2', content: '<p>oat milk</p>', isPinned: true, tags: [] });
    expect(updated.status).to.equal(200);
    expect(updated.body).to.include({ title: 'Groceries v2', isPinned: true });
    expect(updated.body.tags).to.deep.equal([]);

    expect((await request(app).delete(`/api/notes/${id}`).set(auth)).status).to.equal(204);
    expect((await request(app).get(`/api/notes/${id}`).set(auth)).status).to.equal(404);
  });

  it('keeps notes private to their owner', async () => {
    const { app } = buildTestApp();
    const alice = await signUp(app, 'Alice');
    const bob = await signUp(app, 'Bob');

    const note = await request(app).post('/api/notes').set(alice.auth).send({ title: 'Alice only' });
    const id = note.body.id;

    expect((await request(app).get(`/api/notes/${id}`).set(bob.auth)).status).to.equal(404);
    expect((await request(app).put(`/api/notes/${id}`).set(bob.auth).send({ title: 'hijacked' })).status).to.equal(404);
    expect((await request(app).delete(`/api/notes/${id}`).set(bob.auth)).status).to.equal(404);
    expect((await request(app).get('/api/notes').set(bob.auth)).body).to.deep.equal([]);

    const still = await request(app).get(`/api/notes/${id}`).set(alice.auth);
    expect(still.body.title).to.equal('Alice only');
  });

  it('strips scripts and unsafe links from the note body', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);

    const res = await request(app)
      .post('/api/notes')
      .set(auth)
      .send({ title: 'xss', content: '<p onclick="x()">hi</p><script>alert(1)</script><a href="javascript:alert(1)">bad</a><a href="https://ok.example">ok</a>' });

    expect(res.body.content).to.not.match(/script|onclick|javascript:/i);
    expect(res.body.content).to.contain('https://ok.example');
    expect(res.body.content).to.contain('noopener');
  });

  it('validates the payload and the id', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);

    const noTitle = await request(app).post('/api/notes').set(auth).send({ title: '   ' });
    expect(noTitle.status).to.equal(422);
    expect(noTitle.body.details[0].field).to.equal('title');

    const badTag = await request(app).post('/api/notes').set(auth).send({ title: 'x', tags: ['ok', 'no,commas'] });
    expect(badTag.status).to.equal(422);

    expect((await request(app).get('/api/notes/abc').set(auth)).status).to.equal(422);
    expect((await request(app).get('/api/notes/0').set(auth)).status).to.equal(422);
  });

  it('searches, filters by tag and filters pinned, pinned notes first', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);
    const make = (body: object) => request(app).post('/api/notes').set(auth).send(body);

    await make({ title: 'Trip plan', content: '<p>book flights</p>', tags: ['travel'] });
    await make({ title: 'Recipes', content: '<p>pasta</p>', tags: ['food'], isPinned: true });
    await make({ title: 'Budget', content: '<p><strong>flights</strong> cost</p>', tags: ['travel', 'money'] });

    const all = await request(app).get('/api/notes').set(auth);
    expect(all.body[0].title).to.equal('Recipes');

    const search = await request(app).get('/api/notes').query({ search: 'flights' }).set(auth);
    expect(search.body.map((n: { title: string }) => n.title)).to.have.members(['Trip plan', 'Budget']);

    const markup = await request(app).get('/api/notes').query({ search: 'strong' }).set(auth);
    expect(markup.body).to.deep.equal([]);

    const tagged = await request(app).get('/api/notes').query({ tag: 'money' }).set(auth);
    expect(tagged.body).to.have.length(1);

    const pinned = await request(app).get('/api/notes').query({ pinned: 'true' }).set(auth);
    expect(pinned.body.map((n: { title: string }) => n.title)).to.deep.equal(['Recipes']);

    const tags = await request(app).get('/api/tags').set(auth);
    expect(tags.body[0]).to.deep.equal({ name: 'travel', count: 2 });
  });

  it('exports the user\'s notes and imports them into another account', async () => {
    const { app } = buildTestApp();
    const source = await signUp(app, 'Source');
    const target = await signUp(app, 'Target');
    await request(app).post('/api/notes').set(source.auth).send({ title: 'Keep me', content: '<p>x</p>', tags: ['a'] });

    const exported = await request(app).get('/api/notes/export').set(source.auth);
    expect(exported.status).to.equal(200);
    expect(exported.headers['content-disposition']).to.match(/attachment; filename="notes-\d{4}-\d{2}-\d{2}\.json"/);
    expect(exported.body.notes).to.have.length(1);

    const imported = await request(app).post('/api/notes/import').set(target.auth).send({ notes: exported.body.notes });
    expect(imported.status).to.equal(201);
    expect(imported.body.imported).to.equal(1);

    const list = await request(app).get('/api/notes').set(target.auth);
    expect(list.body[0]).to.include({ title: 'Keep me' });
  });

  it('rejects an empty import file', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);
    const res = await request(app).post('/api/notes/import').set(auth).send({ notes: [] });
    expect(res.status).to.equal(422);
  });
});
