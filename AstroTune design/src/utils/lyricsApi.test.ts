import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @vitest-environment jsdom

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
  localStorage.clear();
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

  it('searches by title only when the artist tag is a placeholder (phone MediaStore)', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock
      .mockResolvedValueOnce(mockResponse(404))
      .mockResolvedValueOnce(mockResponse(200, [syncedResult]));

    const request = fetchLyrics('Unknown artist', 'Blinding Lights', 'Unknown album');
    await vi.runAllTimersAsync();

    await expect(request).resolves.toMatchObject({ synced: true, source: 'lrclib' });
    const urls = fetchMock.mock.calls.map(([url]) => new URL(url as string));
    expect(urls.map((url) => url.pathname)).toEqual(['/api/get-cached', '/api/search']);
    expect(urls.every((url) => !url.searchParams.has('artist_name'))).toBe(true);
    expect(urls[0].searchParams.get('track_name')).toBe('Blinding Lights');
    expect(urls[1].searchParams.get('q')).toBe('Blinding Lights');
    expect(urls.every((url) => !url.searchParams.has('album_name'))).toBe(true);
  });

  it('drops placeholder album tags but keeps a real artist tag', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock
      .mockResolvedValueOnce(mockResponse(404))
      .mockResolvedValueOnce(mockResponse(404))
      .mockResolvedValueOnce(mockResponse(200, [syncedResult]));

    const request = fetchLyrics('Real Artist', 'Real Song', '<unknown>');
    await vi.runAllTimersAsync();

    await expect(request).resolves.toMatchObject({ synced: true });
    const urls = fetchMock.mock.calls.map(([url]) => new URL(url as string));
    expect(urls.every((url) => !url.searchParams.has('album_name'))).toBe(true);
    expect(urls[0].searchParams.get('artist_name')).toBe('Real Artist');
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

  it('treats a 400 from an exact lookup as a miss and still searches', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock
      .mockResolvedValueOnce(mockResponse(400))
      .mockResolvedValueOnce(mockResponse(404))
      .mockResolvedValueOnce(mockResponse(200, [syncedResult]));

    const request = fetchLyrics('Bad Request Artist', 'Bad Request Song');
    await vi.runAllTimersAsync();

    await expect(request).resolves.toMatchObject({ synced: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('ignores title-only search results that are a different song', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock
      .mockResolvedValueOnce(mockResponse(404))
      .mockResolvedValueOnce(
        mockResponse(200, [
          { trackName: 'Something Else Entirely', syncedLyrics: '[00:01.00]Wrong song' },
          { trackName: 'Intro', syncedLyrics: '[00:02.00]Right song' },
        ]),
      );

    const request = fetchLyrics('Unknown artist', 'Intro');
    await vi.runAllTimersAsync();

    await expect(request).resolves.toMatchObject({
      lines: [{ time: 2, text: 'Right song' }],
    });
  });

  it('ignores a title-only get-cached hit that is a different song', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock
      .mockResolvedValueOnce(
        mockResponse(200, {
          trackName: 'Some Other Song',
          duration: 180,
          syncedLyrics: '[00:01.00]Wrong song words',
        })
      )
      .mockResolvedValueOnce(
        mockResponse(200, [
          { trackName: 'Intro', duration: 180, syncedLyrics: '[00:02.00]Right song words' },
        ])
      );

    const request = fetchLyrics('Unknown artist', 'Intro');
    await vi.runAllTimersAsync();

    await expect(request).resolves.toMatchObject({
      lines: [{ time: 2, text: 'Right song words' }],
    });
  });

  it('rejects a get-cached hit whose duration is far off', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock
      .mockResolvedValueOnce(
        mockResponse(200, {
          trackName: 'My Song',
          duration: 320,
          syncedLyrics: '[00:01.00]Long live version',
        })
      )
      .mockResolvedValueOnce(
        mockResponse(200, {
          trackName: 'My Song',
          duration: 201,
          syncedLyrics: '[00:03.00]Studio version',
        })
      );

    const request = fetchLyrics('Some Artist', 'My Song', undefined, 200);
    await vi.runAllTimersAsync();

    await expect(request).resolves.toMatchObject({
      lines: [{ time: 3, text: 'Studio version' }],
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('re-queries the server after a cached miss when forced', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock
      .mockResolvedValueOnce(mockResponse(404))
      .mockResolvedValueOnce(mockResponse(404))
      .mockResolvedValueOnce(mockResponse(200, []));

    const miss = fetchLyrics('Later Artist', 'Later Song');
    await vi.runAllTimersAsync();
    await expect(miss).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(mockResponse(200, syncedResult));
    const forced = fetchLyrics('Later Artist', 'Later Song', undefined, undefined, undefined, true);
    await vi.runAllTimersAsync();

    await expect(forced).resolves.toMatchObject({ synced: true });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('uses a valid persisted cache entry without a network request', async () => {
    localStorage.setItem(
      'astrotune:lyrics-cache:v2',
      JSON.stringify({
        'cached artist::cached song': {
          lines: [{ time: 2, text: 'Cached words' }],
          synced: true,
          source: 'lrclib',
        },
      })
    );
    const { fetchLyrics } = await loadApi();
    await expect(fetchLyrics('Cached Artist', 'Cached Song')).resolves.toEqual({
      lines: [{ time: 2, text: 'Cached words' }],
      synced: true,
      source: 'lrclib',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ignores malformed persisted cache entries and re-fetches', async () => {
    localStorage.setItem(
      'astrotune:lyrics-cache:v2',
      JSON.stringify({
        'broken artist::broken song': { lines: 'not-an-array', synced: true, source: 'lrclib' },
        'partial artist::partial song': {
          lines: [{ time: 'soon', text: 42 }],
          synced: true,
          source: 'lrclib',
        },
        'valid artist::valid song': null,
      })
    );
    const { fetchLyrics } = await loadApi();
    fetchMock.mockResolvedValueOnce(mockResponse(200, syncedResult));
    const request = fetchLyrics('Broken Artist', 'Broken Song');
    await vi.runAllTimersAsync();
    await expect(request).resolves.toMatchObject({ synced: true });
    fetchMock.mockResolvedValueOnce(mockResponse(200, syncedResult));
    const partial = fetchLyrics('Partial Artist', 'Partial Song');
    await vi.runAllTimersAsync();
    await expect(partial).resolves.toMatchObject({
      synced: true,
    });
    await expect(fetchLyrics('Valid Artist', 'Valid Song')).resolves.toBeNull();
  });

  it('returns stored lyrics offline on a later play, with no network call', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock.mockResolvedValueOnce(mockResponse(200, syncedResult));
    const first = fetchLyrics('Offline Artist', 'Offline Song');
    await vi.runAllTimersAsync();
    const firstResult = await first;
    expect(firstResult).toMatchObject({ synced: true });
    // The stored record survives in localStorage, not just in memory.
    expect(localStorage.getItem('astrotune:lyrics-cache:v2')).toContain('offline artist::offline song');
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await expect(fetchLyrics('Offline Artist', 'Offline Song')).resolves.toEqual(firstResult);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('hits the same stored record when album or duration tags change', async () => {
    const { fetchLyrics } = await loadApi();
    fetchMock.mockResolvedValueOnce(mockResponse(200, syncedResult));
    const first = fetchLyrics('Stable Artist', 'Stable Song', 'First Album', 180);
    await vi.runAllTimersAsync();
    await first;
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await expect(
      fetchLyrics('Stable Artist', 'Stable Song', 'Different Album', 999)
    ).resolves.toMatchObject({ synced: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses one stored record for every unknown-artist spelling', async () => {
    localStorage.setItem(
      'astrotune:lyrics-cache:v2',
      JSON.stringify({
        '::mystery song': {
          lines: [{ time: 1, text: 'Stored words' }],
          synced: true,
          source: 'lrclib',
        },
      })
    );
    const { fetchLyrics } = await loadApi();
    await expect(fetchLyrics('<unknown>', 'Mystery Song')).resolves.toMatchObject({
      lines: [{ time: 1, text: 'Stored words' }],
    });
    await expect(fetchLyrics('Unknown artist', 'Mystery Song')).resolves.toMatchObject({
      lines: [{ time: 1, text: 'Stored words' }],
    });
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await expect(fetchLyrics('Unknown Artist', 'Mystery Song')).resolves.toMatchObject({ synced: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ignores a completely corrupt persisted cache and re-fetches', async () => {
    localStorage.setItem('astrotune:lyrics-cache:v2', '{this is not json');
    const { fetchLyrics } = await loadApi();
    fetchMock.mockResolvedValueOnce(mockResponse(200, syncedResult));
    const request = fetchLyrics('Corrupt Artist', 'Corrupt Song');
    await vi.runAllTimersAsync();
    await expect(request).resolves.toMatchObject({ synced: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('migrates old v1 stored lyrics to the stable key without a network request', async () => {
    localStorage.setItem(
      'astrotune:lyrics-cache:v1',
      JSON.stringify({
        'old artist::old song::old album::214': {
          lines: [{ time: 3, text: 'Old stored words' }],
          synced: true,
          source: 'lrclib',
        },
      })
    );
    const { fetchLyrics } = await loadApi();
    await expect(fetchLyrics('Old Artist', 'Old Song', 'Any Album', 123)).resolves.toEqual({
      lines: [{ time: 3, text: 'Old stored words' }],
      synced: true,
      source: 'lrclib',
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(localStorage.getItem('astrotune:lyrics-cache:v2')).toContain('old artist::old song');
  });

  it('ignores malformed persisted offsets', async () => {
    localStorage.setItem(
      'astrotune:lyrics-offset:v1',
      JSON.stringify({ 'track-a': 'fast', 'track-b': null, 'track-c': 1.5 })
    );
    const { getOffset } = await loadApi();
    expect(getOffset('track-a')).toBe(0);
    expect(getOffset('track-b')).toBe(0);
    expect(getOffset('track-c')).toBe(1.5);
  });
});
