import { expect } from 'chai';
import jwt from 'jsonwebtoken';
import AuthService from '../src/services/auth.service';
import { MemoryUserRepository } from './helpers/memory';
import { TEST_SETTINGS } from './helpers/testApp';

const input = { name: 'Ayesha', email: 'ayesha@example.com', password: 'correct-horse-9' };

function build() {
  const users = new MemoryUserRepository();
  return { users, service: new AuthService(users, TEST_SETTINGS) };
}

describe('AuthService', () => {
  it('stores a bcrypt hash, never the password', async () => {
    const { users, service } = build();
    await service.register(input);
    expect(users.users[0].passwordHash).to.match(/^\$2[aby]\$/);
    expect(users.users[0].passwordHash).to.not.contain(input.password);
  });

  it('issues a token that authenticates back to the same user', async () => {
    const { service } = build();
    const { token, user } = await service.register(input);
    expect(await service.authenticate(token)).to.deep.equal(user);
  });

  it('rejects a token signed with another secret', async () => {
    const { service } = build();
    const { user } = await service.register(input);
    const forged = jwt.sign({ sub: String(user.id), ver: 0 }, 'some-other-secret-of-sufficient-length-1234');
    let caught: { statusCode?: number } | undefined;
    await service.authenticate(forged).catch((err) => (caught = err));
    expect(caught?.statusCode).to.equal(401);
  });

  it('rejects an expired token', async () => {
    const { service } = build();
    const { user } = await service.register(input);
    const expired = jwt.sign({ sub: String(user.id), ver: 0 }, TEST_SETTINGS.jwtSecret, { expiresIn: -10 });
    let caught: { statusCode?: number } | undefined;
    await service.authenticate(expired).catch((err) => (caught = err));
    expect(caught?.statusCode).to.equal(401);
  });

  it('rejects an unsigned (alg none) token', async () => {
    const { service } = build();
    const { user } = await service.register(input);
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify({ sub: String(user.id), ver: 0 })).toString('base64url');
    let caught: { statusCode?: number } | undefined;
    await service.authenticate(`${header}.${body}.`).catch((err) => (caught = err));
    expect(caught?.statusCode).to.equal(401);
  });

  it('rejects a token for a user that no longer exists', async () => {
    const { users, service } = build();
    const { token } = await service.register(input);
    users.users.length = 0;
    let caught: { statusCode?: number } | undefined;
    await service.authenticate(token).catch((err) => (caught = err));
    expect(caught?.statusCode).to.equal(401);
  });

  it('logs in with the right password and refuses the wrong one', async () => {
    const { service } = build();
    await service.register(input);
    expect((await service.login({ email: input.email, password: input.password })).user.email).to.equal(input.email);

    let caught: { statusCode?: number; message?: string } | undefined;
    await service.login({ email: input.email, password: 'nope-nope-nope' }).catch((err) => (caught = err));
    expect(caught?.statusCode).to.equal(401);
    expect(caught?.message).to.equal('Invalid email or password');
  });
});
