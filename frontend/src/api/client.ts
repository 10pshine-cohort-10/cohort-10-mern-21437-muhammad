const TOKEN_KEY = 'notes.token';
const BASE_URL = '/api';

export const AUTH_EXPIRED_EVENT = 'auth:expired';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  status: number;
  details?: FieldError[];

  constructor(status: number, message: string, details?: FieldError[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** sent as-is instead of JSON, for file uploads */
  file?: Blob;
  signal?: AbortSignal;
}

function encodeBody(body: unknown, file?: Blob): { payload?: BodyInit; type?: string } {
  if (file) return { payload: file, type: 'application/octet-stream' };
  if (body !== undefined) return { payload: JSON.stringify(body), type: 'application/json' };
  return {};
}

async function send(path: string, { method = 'GET', body, file, signal }: RequestOptions = {}) {
  const headers: Record<string, string> = {};
  const token = tokenStorage.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  const { payload, type } = encodeBody(body, file);
  if (type) headers['Content-Type'] = type;

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: payload,
      signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));

    // token expired or got revoked, let the auth context know so it can log out
    if (res.status === 401 && token) {
      tokenStorage.clear();
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    throw new ApiError(res.status, data.message ?? `Request failed (${res.status})`, data.details);
  }

  return res;
}

export async function apiRequest<T>(path: string, options?: RequestOptions): Promise<T> {
  const res = await send(path, options);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function apiDownload(path: string): Promise<{ blob: Blob; filename: string }> {
  const res = await send(path);
  const disposition = res.headers.get('Content-Disposition') ?? '';
  const match = /filename="?([^";]+)"?/.exec(disposition);
  return { blob: await res.blob(), filename: match?.[1] ?? 'download' };
}
