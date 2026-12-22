import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useComponentGenerator } from './useComponentGenerator';

const KEY = 'rcg:components';

const encoder = new TextEncoder();

/** 다음 태스크까지 기다린다. 청크를 서로 다른 태스크로 도착시키는 데 쓴다. */
const tick = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

/** 테스트가 프레임을 직접 진행시킬 수 있게 requestAnimationFrame을 대체한다. */
function stubManualFrames() {
  const queue = new Map<number, FrameRequestCallback>();
  let nextId = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    nextId += 1;
    queue.set(nextId, callback);
    return nextId;
  });
  vi.stubGlobal('cancelAnimationFrame', (handle: number) => {
    queue.delete(handle);
  });
  return {
    pending: () => queue.size,
    runFrame: () =>
      act(() => {
        const callbacks = [...queue.values()];
        queue.clear();
        callbacks.forEach((callback) => callback(0));
      }),
  };
}

/** 이벤트를 한꺼번에 담아 바로 끝나는 NDJSON 응답. */
function ndjsonResponse(...events: object[]): Response {
  const body = events.map((e) => `${JSON.stringify(e)}\n`).join('');
  return new Response(body, { status: 200 });
}

/** 테스트가 청크를 직접 밀어 넣을 수 있는 NDJSON 응답. */
function controllableResponse() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  return {
    response: new Response(body, { status: 200 }),
    push: (event: object) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)),
    close: () => controller.close(),
  };
}

const stored = {
  id: 'saved-1',
  prompt: '저장된 프롬프트',
  code: 'render(<div />);',
  createdAt: '2026-01-02T03:04:05.000Z',
};

describe('useComponentGenerator 저장', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('저장된 컴포넌트 목록을 복원하고 createdAt을 Date로 되돌린다', () => {
    localStorage.setItem(KEY, JSON.stringify([stored]));
    const { result } = renderHook(() => useComponentGenerator());

    expect(result.current.components).toHaveLength(1);
    expect(result.current.components[0].prompt).toBe('저장된 프롬프트');
    expect(result.current.components[0].createdAt).toBeInstanceOf(Date);
    expect(result.current.components[0].createdAt.toISOString()).toBe(stored.createdAt);
  });

  it('형식이 맞지 않는 저장 데이터는 무시하고 빈 목록으로 시작한다', () => {
    localStorage.setItem(KEY, JSON.stringify([{ id: 1, nope: true }]));
    const { result } = renderHook(() => useComponentGenerator());

    expect(result.current.components).toEqual([]);
  });

  it('컴포넌트를 생성하면 목록이 저장된다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        ndjsonResponse(
          { type: 'delta', text: 'render(<b ' },
          { type: 'done', code: 'render(<b />);' },
        ),
      ),
    );
    const { result } = renderHook(() => useComponentGenerator());

    await act(() => result.current.generate('굵은 글씨', undefined, 'google'));

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(KEY)!);
      expect(saved).toHaveLength(1);
      expect(saved[0].prompt).toBe('굵은 글씨');
      expect(saved[0].code).toBe('render(<b />);');
    });
  });

  it('스트리밍 엔드포인트로 요청한다', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(ndjsonResponse({ type: 'done', code: 'render(<b />);' }));
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useComponentGenerator());

    await act(() => result.current.generate('굵은 글씨', 'sk-test', 'anthropic'));

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/generate/stream',
      expect.objectContaining({ method: 'POST' }),
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toEqual({ prompt: '굵은 글씨', apiKey: 'sk-test', provider: 'anthropic' });
  });

  it('생성 중에는 draft에 코드가 쌓이고, 완료되면 같은 id의 컴포넌트로 확정된다', async () => {
    const stream = controllableResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const { result } = renderHook(() => useComponentGenerator());

    let done!: Promise<void>;
    act(() => {
      done = result.current.generate('버튼', undefined, 'google');
    });
    expect(result.current.draft).toBeNull();

    stream.push({ type: 'delta', text: 'const A' });
    await waitFor(() => expect(result.current.draft?.code).toBe('const A'));
    expect(result.current.components).toHaveLength(0);

    stream.push({ type: 'delta', text: ' = () => null;' });
    await waitFor(() => expect(result.current.draft?.code).toBe('const A = () => null;'));
    const draftId = result.current.draft!.id;
    expect(result.current.draft?.prompt).toBe('버튼');

    stream.push({ type: 'done', code: 'const A = () => null;\n\nrender(<A />);' });
    stream.close();
    await act(() => done);

    expect(result.current.draft).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.components).toHaveLength(1);
    expect(result.current.components[0].id).toBe(draftId);
    expect(result.current.components[0].code).toBe('const A = () => null;\n\nrender(<A />);');
  });

  it('done을 받는 즉시 draft를 비워 같은 카드가 두 장 보이지 않는다', async () => {
    const stream = controllableResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const { result } = renderHook(() => useComponentGenerator());

    let finished!: Promise<void>;
    act(() => {
      finished = result.current.generate('버튼', undefined, 'google');
    });
    stream.push({ type: 'delta', text: 'const Card' });
    await waitFor(() => expect(result.current.draft).not.toBeNull());

    // 스트림은 아직 닫지 않는다. done 처리와 draft 정리가 같은 시점에 일어나야 한다.
    stream.push({ type: 'done', code: 'const Card = 1;' });
    await waitFor(() => expect(result.current.components).toHaveLength(1));

    expect(result.current.draft).toBeNull();

    stream.close();
    await act(() => finished);
  });

  it('프레임이 오기 전에 도착한 delta들은 한 번의 갱신으로 묶는다', async () => {
    const frames = stubManualFrames();
    const stream = controllableResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const { result } = renderHook(() => useComponentGenerator());

    let finished!: Promise<void>;
    act(() => {
      finished = result.current.generate('버튼', undefined, 'google');
    });

    // 실제 네트워크처럼 청크가 서로 다른 태스크로 도착하게 한다. (같은 틱이면 React가 알아서 묶는다)
    const chunks = Array.from({ length: 40 }, (_, i) => `x${i};`);
    for (const text of chunks) {
      stream.push({ type: 'delta', text });
      await tick();
    }

    // 프레임이 오기 전에는 화면(draft)이 갱신되지 않고, 예약도 하나뿐이다.
    expect(result.current.draft).toBeNull();
    expect(frames.pending()).toBe(1);

    frames.runFrame();

    expect(result.current.draft?.code).toBe(chunks.join(''));

    stream.push({ type: 'done', code: 'render(<b />);' });
    stream.close();
    await act(() => finished);
  });

  it('done 이후에는 예약된 프레임 갱신이 draft를 되살리지 않는다', async () => {
    const frames = stubManualFrames();
    const stream = controllableResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const { result } = renderHook(() => useComponentGenerator());

    let finished!: Promise<void>;
    act(() => {
      finished = result.current.generate('버튼', undefined, 'google');
    });
    stream.push({ type: 'delta', text: 'const Card' });
    await tick();
    expect(frames.pending()).toBe(1); // 아직 실행되지 않은 프레임 갱신이 남아 있다.

    // 스트림은 닫지 않는다. done 처리 자체가 예약된 프레임을 취소해야 한다.
    stream.push({ type: 'done', code: 'const Card = 1;' });
    await tick();
    expect(result.current.components).toHaveLength(1);
    expect(frames.pending()).toBe(0);

    frames.runFrame();

    expect(result.current.draft).toBeNull();

    stream.close();
    await act(() => finished);
  });

  it('생성 중에 다시 generate를 호출해도 요청은 한 번만 보낸다', async () => {
    const stream = controllableResponse();
    const fetchMock = vi.fn().mockResolvedValue(stream.response);
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useComponentGenerator());

    let first!: Promise<void>;
    act(() => {
      first = result.current.generate('첫 번째', undefined, 'google');
    });
    await act(() => result.current.generate('두 번째', undefined, 'google'));

    expect(fetchMock).toHaveBeenCalledTimes(1);

    stream.push({ type: 'done', code: 'render(<b />);' });
    stream.close();
    await act(() => first);
  });

  it('언마운트되면 진행 중인 요청을 취소한다', async () => {
    const stream = controllableResponse();
    const fetchMock = vi.fn().mockResolvedValue(stream.response);
    vi.stubGlobal('fetch', fetchMock);
    const { result, unmount } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('버튼', undefined, 'google');
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const signal: AbortSignal = fetchMock.mock.calls[0][1].signal;
    expect(signal.aborted).toBe(false);

    unmount();

    expect(signal.aborted).toBe(true);
  });

  it('스트림 중간에 error 이벤트가 오면 에러를 표시하고 draft를 버린다', async () => {
    const stream = controllableResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const { result } = renderHook(() => useComponentGenerator());

    let done!: Promise<void>;
    act(() => {
      done = result.current.generate('버튼', undefined, 'google');
    });
    stream.push({ type: 'delta', text: 'const A' });
    await waitFor(() => expect(result.current.draft).not.toBeNull());

    stream.push({ type: 'error', error: '생성된 코드가 너무 길어 잘렸습니다.', status: 500 });
    stream.close();
    await act(() => done);

    expect(result.current.error).toBe('생성된 코드가 너무 길어 잘렸습니다.');
    expect(result.current.draft).toBeNull();
    expect(result.current.components).toHaveLength(0);
    expect(result.current.isLoading).toBe(false);
  });

  it('스트림이 시작되기 전 HTTP 오류는 JSON의 error 메시지를 보여준다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: '요청이 너무 많습니다.' }), { status: 429 }),
      ),
    );
    const { result } = renderHook(() => useComponentGenerator());

    await act(() => result.current.generate('버튼', undefined, 'google'));

    expect(result.current.error).toBe('요청이 너무 많습니다.');
    expect(result.current.draft).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('done 이벤트 없이 스트림이 끝나면 에러로 처리하고 draft를 버린다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(ndjsonResponse({ type: 'delta', text: 'const A' })),
    );
    const { result } = renderHook(() => useComponentGenerator());

    await act(() => result.current.generate('버튼', undefined, 'google'));

    expect(result.current.error).toBe('Stream ended unexpectedly');
    expect(result.current.draft).toBeNull();
    expect(result.current.components).toHaveLength(0);
  });

  it('전체 삭제하면 저장된 목록도 비워진다', async () => {
    localStorage.setItem(KEY, JSON.stringify([stored]));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => result.current.clearAll());

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual([]);
    });
  });
});
