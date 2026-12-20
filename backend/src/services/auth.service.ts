import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import type { UserRepository } from '../repositories/user.repository';
import type { ProfileStats, PublicUser, UserRecord } from '../types/domain';
import type { LoginInput, ProfileInput, RegisterInput } from '../validation/schemas';
import AppError from '../utils/AppError';
import logger from '../config/logger';

export interface AuthSettings {
  jwtSecret: string;
  jwtExpiresIn: string;
  bcryptRounds: number;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

interface TokenPayload {
  sub: string;
  ver: number;
}

const INVALID_CREDENTIALS = 'Invalid email or password';
const log = logger.child({ module: 'auth' });

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  };
}

export default class AuthService {
  // compared against when the email is unknown, so a miss costs the same time as a wrong password
  private readonly decoyHash: string;

  constructor(
    private readonly users: UserRepository,
    private readonly settings: AuthSettings,
  ) {
    this.decoyHash = bcrypt.hashSync('decoy-password-for-timing', settings.bcryptRounds);
  }

  async register(input: RegisterInput): Promise<AuthResult> {
    const passwordHash = await bcrypt.hash(input.password, this.settings.bcryptRounds);
    const user = await this.users.create({ name: input.name, email: input.email, passwordHash });
    log.info({ userId: user.id }, 'User registered');
    return { user: toPublicUser(user), token: this.signToken(user) };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email);
    const matches = await bcrypt.compare(input.password, user?.passwordHash ?? this.decoyHash);

    if (!user || !matches) {
      log.warn({ userId: user?.id }, 'Failed login attempt');
      throw AppError.unauthorized(INVALID_CREDENTIALS);
    }

    log.info({ userId: user.id }, 'User logged in');
    return { user: toPublicUser(user), token: this.signToken(user) };
  }

  /** Resolves a bearer token to its user, or throws 401. */
  async authenticate(token: string): Promise<PublicUser> {
    let payload: TokenPayload;
    try {
      payload = jwt.verify(token, this.settings.jwtSecret, { algorithms: ['HS256'] }) as unknown as TokenPayload;
    } catch {
      throw AppError.unauthorized('Your session has expired, please log in again');
    }

    const user = await this.users.findById(Number(payload.sub));
    // a bumped token_version means the user logged out since this token was issued
    if (!user || user.tokenVersion !== payload.ver) {
      throw AppError.unauthorized('Your session has expired, please log in again');
    }
    return toPublicUser(user);
  }

  async getProfile(userId: number): Promise<{ user: PublicUser; stats: ProfileStats }> {
    const user = await this.users.findById(userId);
    if (!user) throw AppError.unauthorized();
    const stats = await this.users.getStats(userId);
    return { user: toPublicUser(user), stats };
  }

  async updateProfile(userId: number, input: ProfileInput): Promise<PublicUser> {
    const user = await this.users.updateProfile(userId, input);
    if (!user) throw AppError.unauthorized();
    log.info({ userId }, 'Profile updated');
    return toPublicUser(user);
  }

  async logout(userId: number): Promise<void> {
    await this.users.bumpTokenVersion(userId);
    log.info({ userId }, 'User logged out');
  }

  private signToken(user: UserRecord): string {
    const payload: TokenPayload = { sub: String(user.id), ver: user.tokenVersion };
    const options: SignOptions = {
      algorithm: 'HS256',
      expiresIn: this.settings.jwtExpiresIn as SignOptions['expiresIn'],
    };
    return jwt.sign(payload, this.settings.jwtSecret, options);
  }
}
