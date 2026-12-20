import { expect } from 'chai';
import request from 'supertest';
import { buildTestApp, signUp } from './helpers/testApp';

const valid = { name: 'Ayesha Khan', email: 'Ayesha@Example.com', password: 'correct-horse-9' };

describe('POST /api/auth/register', () => {
  it('creates the account, lowercases the email and never returns the hash', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/auth/register').send(valid);

    expect(res.status).to.equal(201);
    expect(res.body.token).to.be.a('string');
    expect(res.body.user).to.include({ name: 'Ayesha Khan', email: 'ayesha@example.com' });
    expect(JSON.stringify(res.body)).to.not.match(/password|hash/i);
  });

  it('rejects a duplicate email with a field error', async () => {
    const { app } = buildTestApp();
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app).post('/api/auth/register').send({ ...valid, email: 'ayesha@example.com' });

    expect(res.status).to.equal(409);
    expect(res.body.details).to.deep.equal([{ field: 'email', message: 'This email is already registered' }]);
  });

  it('returns a message per invalid field', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/auth/register').send({ name: ' ', email: 'nope', password: 'short' });

    expect(res.status).to.equal(422);
    const fields = res.body.details.map((d: { field: string }) => d.field);
    expect(fields).to.have.members(['name', 'email', 'password']);
  });

  it('rejects passwords over bcrypt\'s 72 byte limit instead of truncating them', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/auth/register').send({ ...valid, password: 'x'.repeat(73) });
    expect(res.status).to.equal(422);
  });
});

describe('POST /api/auth/login', () => {
  it('returns a token for the right credentials', async () => {
    const { app } = buildTestApp();
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app).post('/api/auth/login').send({ email: 'AYESHA@example.com', password: valid.password });

    expect(res.status).to.equal(200);
    expect(res.body.token).to.be.a('string');
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const { app } = buildTestApp();
    await request(app).post('/api/auth/register').send(valid);

    const wrongPassword = await request(app).post('/api/auth/login').send({ email: 'ayesha@example.com', password: 'wrong-password' });
    const unknownEmail = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'wrong-password' });

    expect(wrongPassword.status).to.equal(401);
    expect(unknownEmail.status).to.equal(401);
    expect(wrongPassword.body.message).to.equal(unknownEmail.body.message);
  });
});

describe('session endpoints', () => {
  it('GET /me needs a token', async () => {
    const { app } = buildTestApp();
    expect((await request(app).get('/api/auth/me')).status).to.equal(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage')).status).to.equal(401);
  });

  it('GET /me returns the user with their stats', async () => {
    const { app } = buildTestApp();
    const session = await signUp(app, 'Sara');
    await request(app).post('/api/notes').set(session.auth).send({ title: 'One', tags: ['a', 'b'], isPinned: true });

    const res = await request(app).get('/api/auth/me').set(session.auth);
    expect(res.status).to.equal(200);
    expect(res.body.user.name).to.equal('Sara');
    expect(res.body.stats).to.deep.equal({ totalNotes: 1, pinnedNotes: 1, tags: 2 });
  });

  it('PUT /me updates name and email, keeping the session valid', async () => {
    const { app } = buildTestApp();
    const session = await signUp(app, 'Sara');

    const res = await request(app).put('/api/auth/me').set(session.auth).send({ name: ' Sara Ali ', email: 'Sara.Ali@Example.com' });
    expect(res.status).to.equal(200);
    expect(res.body.user).to.include({ name: 'Sara Ali', email: 'sara.ali@example.com' });
    expect((await request(app).get('/api/auth/me').set(session.auth)).body.user.name).to.equal('Sara Ali');
  });

  it('PUT /me rejects a taken email, bad input and a missing token', async () => {
    const { app } = buildTestApp();
    const first = await signUp(app);
    const second = await signUp(app);
    const taken = (await request(app).get('/api/auth/me').set(first.auth)).body.user.email;

    const dup = await request(app).put('/api/auth/me').set(second.auth).send({ name: 'X', email: taken });
    expect(dup.status).to.equal(409);
    expect(dup.body.details[0].field).to.equal('email');
    expect((await request(app).put('/api/auth/me').set(second.auth).send({ name: '', email: 'nope' })).status).to.equal(422);
    expect((await request(app).put('/api/auth/me').send({ name: 'X', email: 'x@y.com' })).status).to.equal(401);
  });

  it('logout invalidates the token that was used', async () => {
    const { app } = buildTestApp();
    const session = await signUp(app);

    const out = await request(app).post('/api/auth/logout').set(session.auth);
    expect(out.status).to.equal(204);

    const after = await request(app).get('/api/auth/me').set(session.auth);
    expect(after.status).to.equal(401);
  });

  it('throttles repeated login attempts', async () => {
    const { app } = buildTestApp({ authLimit: 2 });
    const attempt = () => request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'whatever' });

    await attempt();
    await attempt();
    const blocked = await attempt();
    expect(blocked.status).to.equal(429);
  });
});
