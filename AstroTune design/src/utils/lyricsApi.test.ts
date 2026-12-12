import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function mockResponse(status: number, body: unknown = null): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: vi.fn().mockResolvedValue(body),
  } as unknown as Response;
}

const syncedResult = {
  syncedLyrics: '[00:01.00]Hello world',
  plainLyrics: null,
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(0);
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function loadApi() {
  return import('./lyricsApi');
}

describe('parseLRC', () => {
  it('parses standard LRC lines and sorts them by timestamp', async () => {
    const { parseLRC } = await loadApi();
    expect(parseLRC('[00:03.50]World\n[00:01.25]Hello')).toEqual([
      { time: 1.25, text: 'Hello' },
      { time: 3.5, text: 'World' },
    ]);
  });

  it('expands multiple line timestamps without duplicating the text within a line', async () => {
    const { parseLRC } = await loadApi();
    expect(parseLRC('[00:01.00][00:04.00]Repeated line')).toEqual([
      { time: 1, text: 'Repeated line' },
      { time: 4, text: 'Repeated line' },
    ]);
  });

  it('parses enhanced LRC word timestamps', async () => {
    const { parseLRC } = await loadApi();
    expect(parseLRC('[00:10.00]<00:10.00>Hello <00:10.50>brave world')).toEqual([
      {
        time: 10,
        text: 'Hello brave world',
        words: [
          { time: 10, text: 'Hello' },
          { time: 10.5, text: 'brave world' },
        ],
      },
    ]);
  });

  it('applies LRC offsets to both line and word timestamps', async () => {
    const { parseLRC } = await loadApi();
    expect(parseLRC('[offset:+500]\n[00:01.00]<00:01.25>Hello <00:01.50>world')).toEqual([
      {
        time: 1.5,
        text: 'Hello world',
        words: [
          { time: 1.75, text: 'Hello' },
          { time: 2, text: 'world' },
        ],
      },
    ]);
  });
});

describe('fetchLyrics', () => {
  it('returns plain lyrics as untimed lines', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock.mockResolvedValueOnce(
      mockResponse(200, { syncedLyrics: null, plainLyrics: 'First line\n\nSecond line' })
    );

    const request = fetchLyrics('Plain Artist', 'Plain Song');
    await vi.runAllTimersAsync();

    await expect(request).resolves.toEqual({
      lines: [
        { time: 0, text: 'First line' },
        { time: 0.001, text: 'Second line' },
      ],
      synced: false,
      source: 'plain',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('caches a confirmed null only after all lookup variants return no lyrics', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock
      .mockResolvedValueOnce(mockResponse(404))
      .mockResolvedValueOnce(mockResponse(404))
      .mockResolvedValueOnce(mockResponse(200, []));

    const request = fetchLyrics('Missing Artist', 'Missing Song');
    await vi.runAllTimersAsync();
    await expect(request).resolves.toBeNull();
    await expect(fetchLyrics('Missing Artist', 'Missing Song')).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('falls through a retryable get-cached error to a successful search', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock
      .mockResolvedValueOnce(mockResponse(503))
      .mockResolvedValueOnce(mockResponse(404))
      .mockResolvedValueOnce(mockResponse(200, [syncedResult]));

    const request = fetchLyrics('Transient Artist', 'Transient Song');
    await vi.runAllTimersAsync();

    await expect(request).resolves.toMatchObject({ synced: true, source: 'lrclib' });
    expect(fetchMock.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
      '/api/get-cached',
      '/api/get',
      '/api/search',
    ]);
  });

  it('propagates network errors without caching them as misses', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));

    const failed = fetchLyrics('Network Artist', 'Network Song');
    const failureAssertion = expect(failed).rejects.toThrow('offline');
    await vi.runAllTimersAsync();
    await failureAssertion;

    fetchMock.mockResolvedValueOnce(mockResponse(200, syncedResult));
    const retry = fetchLyrics('Network Artist', 'Network Song');
    await vi.runAllTimersAsync();
    await expect(retry).resolves.toMatchObject({ synced: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('cancels while waiting for the throttle without starting fetch', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock.mockResolvedValueOnce(mockResponse(200, syncedResult));
    const first = fetchLyrics('Throttle Artist', 'First Song');
    await vi.runAllTimersAsync();
    await first;
    vi.setSystemTime(0);

    const controller = new AbortController();
    const reason = new DOMException('Caller cancelled', 'AbortError');
    const waiting = fetchLyrics('Throttle Artist', 'Waiting Song', undefined, undefined, controller.signal);
    const assertion = expect(waiting).rejects.toBe(reason);
    controller.abort(reason);

    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('propagates caller AbortError and aborts an in-flight fetch', async () => {
    const { fetchLyrics } = await loadApi();
    let requestSignal: AbortSignal | null | undefined;
    fetchMock.mockImplementation((_input: RequestInfo | URL, init?: RequestInit) => {
      requestSignal = init?.signal;
      return new Promise((_resolve, reject) => {
        if (requestSignal?.aborted) reject(requestSignal.reason);
        else requestSignal?.addEventListener('abort', () => reject(requestSignal?.reason), { once: true });
      });
    });

    const controller = new AbortController();
    const reason = new DOMException('Caller cancelled', 'AbortError');
    const request = fetchLyrics('Abort Artist', 'Abort Song', undefined, undefined, controller.signal);
    const assertion = expect(request).rejects.toBe(reason);
    await vi.advanceTimersByTimeAsync(1100);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    controller.abort(reason);
    await assertion;
    expect(requestSignal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('times out an in-flight fetch and allows the same track to retry', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock.mockImplementationOnce((_input: RequestInfo | URL, init?: RequestInit) => {
      const signal = init?.signal;
      return new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
    });

    const timedOut = fetchLyrics('Timeout Artist', 'Timeout Song');
    const timeoutAssertion = expect(timedOut).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(12_000);
    await timeoutAssertion;
    expect(vi.getTimerCount()).toBe(0);

    fetchMock.mockResolvedValueOnce(mockResponse(200, syncedResult));
    const retry = fetchLyrics('Timeout Artist', 'Timeout Song');
    await vi.runAllTimersAsync();
    await expect(retry).resolves.toMatchObject({ synced: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
