import dotenv from 'dotenv';

dotenv.config({ quiet: true });

export interface DbConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  /** Path to the CA certificate that signed the server's TLS certificate. Unset means no TLS. */
  sslCa?: string;
}

export interface EnvConfig {
  nodeEnv: string;
  port: number;
  logLevel: string;
  corsOrigin: string;
  db: DbConfig;
  jwtSecret: string;
  jwtExpiresIn: string;
  bcryptRounds: number;
  authRateLimitMax: number;
}

const DEFAULT_PORT = 5000;
const MIN_JWT_SECRET_LENGTH = 32;

/** Keeps an explicit PORT=0 (ephemeral port); falls back only when unset or invalid. */
function parsePort(raw: string | undefined, fallback = DEFAULT_PORT): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const port = Number(raw);
  return Number.isInteger(port) && port >= 0 && port <= 65535 ? port : fallback;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return raw !== undefined && Number.isInteger(value) && value > 0 ? value : fallback;
}

function readJwtSecret(nodeEnv: string): string {
  const secret = process.env.JWT_SECRET;
  if (nodeEnv === 'test') return secret || 'test-only-secret-that-is-long-enough-to-pass';
  if (!secret || secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be set and at least ${MIN_JWT_SECRET_LENGTH} characters long`);
  }
  return secret;
}

const nodeEnv = process.env.NODE_ENV || 'development';

const env: EnvConfig = {
  nodeEnv,
  port: parsePort(process.env.PORT),
  logLevel: process.env.LOG_LEVEL || 'info',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parsePort(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'draftlynote',
    sslCa: process.env.DB_SSL_CA || undefined,
  },
  jwtSecret: readJwtSecret(nodeEnv),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // 4 keeps the test suite fast; real runs use a work factor that is expensive to brute force
  bcryptRounds: nodeEnv === 'test' ? 4 : parsePositiveInt(process.env.BCRYPT_ROUNDS, 12),
  authRateLimitMax: nodeEnv === 'test' ? 1000 : parsePositiveInt(process.env.AUTH_RATE_LIMIT_MAX, 20),
};

export default env;
