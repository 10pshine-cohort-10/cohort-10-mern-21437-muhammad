import { expect } from 'chai';
import request from 'supertest';
import { buildTestApp, signUp } from './helpers/testApp';

type App = ReturnType<typeof buildTestApp>['app'];

async function seed(app: App, auth: { Authorization: string }) {
  const first = await request(app)
    .post('/api/notes')
    .set(auth)
    .send({ title: 'Trip plan', content: '<p>Book <strong>early</strong></p>', tags: ['travel'], isPinned: true });
  await request(app).post('/api/notes').set(auth).send({ title: 'Recipes', content: '<p>pasta</p>' });
  return first.body.id as number;
}

const binary = (res: request.Response, done: (err: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => done(null, Buffer.concat(chunks)));
};

describe('GET /api/notes/export', () => {
  const formats: [string, string, RegExp][] = [
    ['csv', 'text/csv', /^notes-\d{4}-\d{2}-\d{2}\.csv$/],
    ['md', 'text/markdown', /\.md$/],
    ['doc', 'application/msword', /\.doc$/],
    ['pdf', 'application/pdf', /\.pdf$/],
    ['json', 'application/json', /\.json$/],
  ];

  for (const [format, type, name] of formats) {
    it(`returns a ${format} download`, async () => {
      const { app } = buildTestApp();
      const { auth } = await signUp(app);
      await seed(app, auth);

      const res = await request(app).get('/api/notes/export').query({ format }).set(auth).buffer(true).parse(binary);

      expect(res.status).to.equal(200);
      expect(res.headers['content-type']).to.contain(type);
      expect(res.headers['content-disposition']).to.match(/^attachment; filename="/);
      expect(res.headers['content-disposition'].match(/filename="([^"]+)"/)?.[1]).to.match(name);
      expect((res.body as Buffer).length).to.be.greaterThan(50);
    });
  }

  it('exports a single note under its own name', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);
    const id = await seed(app, auth);

    const res = await request(app).get('/api/notes/export').query({ format: 'md', ids: String(id) }).set(auth);
    expect(res.headers['content-disposition']).to.contain('filename="trip-plan.md"');
    expect(res.text).to.contain('# Trip plan').and.to.not.contain('Recipes');
  });

  it('never exports somebody else\'s note, even by id', async () => {
    const { app } = buildTestApp();
    const owner = await signUp(app);
    const other = await signUp(app);
    const id = await seed(app, owner.auth);

    const res = await request(app).get('/api/notes/export').query({ format: 'csv', ids: String(id) }).set(other.auth);
    expect(res.status).to.equal(404);
  });

  it('rejects unknown formats and malformed ids', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);
    expect((await request(app).get('/api/notes/export').query({ format: 'exe' }).set(auth)).status).to.equal(422);
    expect((await request(app).get('/api/notes/export').query({ ids: '1;DROP' }).set(auth)).status).to.equal(422);
  });

  it('protects csv cells that look like formulas', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);
    await request(app).post('/api/notes').set(auth).send({ title: '=HYPERLINK("http://evil.test")' });

    const res = await request(app).get('/api/notes/export').query({ format: 'csv' }).set(auth);
    expect(res.text).to.contain(`'=HYPERLINK`);
  });
});

describe('POST /api/notes/import/file', () => {
  const upload = (app: App, auth: { Authorization: string }, format: string, body: string | Buffer, name = 'file') =>
    request(app)
      .post('/api/notes/import/file')
      .query({ format, name })
      .set(auth)
      .set('Content-Type', 'application/octet-stream')
      .send(body);

  it('imports a csv', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);

    const res = await upload(app, auth, 'csv', 'title,content,tags\nOne,hello,a;b\nTwo,world,\n');
    expect(res.status).to.equal(201);
    expect(res.body.imported).to.equal(2);

    const list = await request(app).get('/api/notes').set(auth);
    expect(list.body.map((n: { title: string }) => n.title)).to.have.members(['One', 'Two']);
    expect(list.body.find((n: { title: string }) => n.title === 'One').tags).to.have.members(['a', 'b']);
  });

  it('round trips a Word export through import into another account', async () => {
    const { app } = buildTestApp();
    const source = await signUp(app);
    const target = await signUp(app);
    await seed(app, source.auth);

    const doc = await request(app).get('/api/notes/export').query({ format: 'doc' }).set(source.auth);
    const res = await upload(app, target.auth, 'doc', doc.text, 'notes.doc');
    expect(res.body.imported).to.equal(2);

    const list = await request(app).get('/api/notes').set(target.auth);
    const trip = list.body.find((n: { title: string }) => n.title === 'Trip plan');
    expect(trip).to.include({ isPinned: true });
    expect(trip.tags).to.deep.equal(['travel']);
    expect(trip.content).to.contain('<strong>early</strong>');
  });

  it('cleans markup inside an imported document', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);

    await upload(app, auth, 'doc', '<html><head><title>Page</title></head><body><p onclick="x()">hi</p><script>alert(1)</script></body></html>');
    const list = await request(app).get('/api/notes').set(auth);
    expect(list.body[0].content).to.not.match(/script|onclick/);
  });

  it('returns a readable error for bad files', async () => {
    const { app } = buildTestApp();
    const { auth } = await signUp(app);

    const noColumns = await upload(app, auth, 'csv', 'foo,bar\n1,2');
    expect(noColumns.status).to.equal(422);
    expect(noColumns.body.details[0].field).to.equal('file');

    const empty = await upload(app, auth, 'csv', '');
    expect(empty.status).to.equal(422);

    expect((await upload(app, auth, 'pdf', 'x')).status).to.equal(422);
  });

  it('requires a login', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/notes/import/file').query({ format: 'csv' }).send('a');
    expect(res.status).to.equal(401);
  });
});
