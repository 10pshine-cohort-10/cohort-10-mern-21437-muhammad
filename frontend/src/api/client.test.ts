import { apiRequest, ApiError, tokenStorage, AUTH_EXPIRED_EVENT } from './client';

function mockFetch(status: number, body?: unknown) {
  const res = {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    headers: new Headers(),
  };
  const fn = jest.fn().mockResolvedValue(res);
  globalThis.fetch = fn;
  return fn;
}

describe('apiRequest', () => {
  it('sends the saved token and json body', async () => {
    tokenStorage.set('abc');
    const fetchMock = mockFetch(200, { ok: true });

    const data = await apiRequest('/notes', { method: 'POST', body: { title: 'x' } });

    expect(data).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/notes');
    expect(init.headers.Authorization).toBe('Bearer abc');
    expect(init.body).toBe(JSON.stringify({ title: 'x' }));
  });

  it('returns undefined for 204 responses', async () => {
    mockFetch(204);
    await expect(apiRequest('/notes/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('throws ApiError with the server message and details', async () => {
    mockFetch(400, { message: 'Validation failed', details: [{ field: 'title', message: 'Title is required' }] });

    const err = (await apiRequest('/notes').catch((e: unknown) => e)) as ApiError;

    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.details?.[0].field).toBe('title');
  });

  it('clears the token and fires an event on 401', async () => {
    tokenStorage.set('old');
    mockFetch(401, { message: 'expired' });
    const listener = jest.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, listener);

    await apiRequest('/notes').catch(() => undefined);

    expect(tokenStorage.get()).toBeNull();
    expect(listener).toHaveBeenCalled();
    window.removeEventListener(AUTH_EXPIRED_EVENT, listener);
  });

  it('gives a friendly message when the server is down', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const err = (await apiRequest('/notes').catch((e: unknown) => e)) as ApiError;
    expect(err.status).toBe(0);
    expect(err.message).toMatch(/could not reach the server/i);
  });
});
