import { describe, it, expect } from 'vitest';
import {
  readSseData,
  anthropicText,
  googleChunk,
  encodeEvent,
  mapProviderError,
  streamEvents,
  toNdjsonBody,
  validateGenerateRequest,
  UserFacingError,
} from './stream';

function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>): Promise<string[]> {
  const out: string[] = [];
  for await (const data of readSseData(stream)) out.push(data);
  return out;
}

describe('readSseData', () => {
  it('data: 줄의 페이로드를 순서대로 돌려준다', async () => {
    const result = await collect(streamOf('data: {"a":1}\n\ndata: {"a":2}\n\n'));
    expect(result).toEqual(['{"a":1}', '{"a":2}']);
  });

  it('청크 경계가 줄 중간에 걸쳐도 이어 붙여서 읽는다', async () => {
    const result = await collect(streamOf('data: {"a"', ':1}\n\nda', 'ta: {"a":2}\n\n'));
    expect(result).toEqual(['{"a":1}', '{"a":2}']);
  });

  it('멀티바이트 문자가 청크 경계에서 잘려도 깨지지 않는다', async () => {
    const bytes = new TextEncoder().encode('data: 한글\n\n');
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 8)); // "data: " + 한글의 첫 바이트 일부
        controller.enqueue(bytes.slice(8));
        controller.close();
      },
    });
    expect(await collect(stream)).toEqual(['한글']);
  });

  it('CRLF 줄바꿈과 data 외의 줄(event:, 주석)은 무시한다', async () => {
    const result = await collect(streamOf('event: x\r\n: ping\r\ndata: {"a":1}\r\n\r\n'));
    expect(result).toEqual(['{"a":1}']);
  });

  it('개행 없이 끝난 마지막 data 줄도 돌려준다', async () => {
    expect(await collect(streamOf('data: {"a":1}'))).toEqual(['{"a":1}']);
  });

  it('소비자가 중간에 그만두면 원본 스트림을 취소한다', async () => {
    let cancelled = false;
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(encoder.encode('data: {"a":1}\n\n'));
      },
      cancel() {
        cancelled = true;
      },
    });

    const iterator = readSseData(stream);
    await iterator.next();
    await iterator.return(undefined);

    expect(cancelled).toBe(true);
  });

  it('[DONE] 마커는 건너뛴다', async () => {
    expect(await collect(streamOf('data: {"a":1}\n\ndata: [DONE]\n\n'))).toEqual(['{"a":1}']);
  });
});

describe('anthropicText', () => {
  it('content_block_delta의 text_delta에서 텍스트를 꺼낸다', () => {
    const data = JSON.stringify({
      type: 'content_block_delta',
      delta: { type: 'text_delta', text: 'const A' },
    });
    expect(anthropicText(data)).toBe('const A');
  });

  it('텍스트가 없는 이벤트는 빈 문자열을 돌려준다', () => {
    expect(anthropicText(JSON.stringify({ type: 'message_start' }))).toBe('');
    expect(anthropicText(JSON.stringify({ type: 'ping' }))).toBe('');
  });

  it('max_tokens로 끝났다는 message_delta는 잘림 에러를 던진다', () => {
    const data = JSON.stringify({
      type: 'message_delta',
      delta: { stop_reason: 'max_tokens' },
    });
    expect(() => anthropicText(data)).toThrow('너무 길어 잘렸습니다');
  });

  it('end_turn으로 끝난 message_delta는 빈 문자열을 돌려준다', () => {
    const data = JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'end_turn' } });
    expect(anthropicText(data)).toBe('');
  });

  it('error 이벤트는 에러를 던진다', () => {
    const data = JSON.stringify({
      type: 'error',
      error: { type: 'overloaded_error', message: 'Overloaded' },
    });
    expect(() => anthropicText(data)).toThrow('Overloaded');
  });
});

describe('googleChunk', () => {
  it('candidates의 parts 텍스트를 이어 붙인다', () => {
    const data = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'const ' }, { text: 'A' }] } }],
    });
    expect(googleChunk(data)).toBe('const A');
  });

  it('finishReason이 MAX_TOKENS이면 잘림 안내(UserFacingError)를 던진다', () => {
    const data = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'x' }] }, finishReason: 'MAX_TOKENS' }],
    });
    expect(() => googleChunk(data)).toThrow(UserFacingError);
    expect(() => googleChunk(data)).toThrow('너무 길어 잘렸습니다');
  });

  it('MAX_TOKENS 잘림은 화면에 안내 문구 그대로 전달된다', async () => {
    async function* truncatedStream(): AsyncGenerator<string> {
      yield 'const Card';
      googleChunk(
        JSON.stringify({ candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }] }),
      );
    }

    const events = await lines(truncatedStream());

    expect(events.at(-1)).toMatchObject({
      type: 'error',
      error: expect.stringContaining('너무 길어 잘렸습니다'),
    });
  });

  it('error 청크는 에러를 던진다', () => {
    const data = JSON.stringify({ error: { code: 503, message: 'The model is overloaded' } });
    expect(() => googleChunk(data)).toThrow('overloaded');
  });

  it('SAFETY 같은 비정상 finishReason은 에러를 던진다', () => {
    const data = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'x' }] }, finishReason: 'SAFETY' }],
    });
    expect(() => googleChunk(data)).toThrow('SAFETY');
  });

  it('STOP으로 끝난 청크는 정상이다', () => {
    const data = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'x' }] }, finishReason: 'STOP' }],
    });
    expect(googleChunk(data)).toBe('x');
  });

  it('candidates가 없으면 빈 텍스트를 돌려준다', () => {
    expect(googleChunk(JSON.stringify({}))).toBe('');
  });
});

describe('encodeEvent', () => {
  it('이벤트를 JSON 한 줄(NDJSON)로 직렬화한다', () => {
    expect(encodeEvent({ type: 'delta', text: '안녕\n' })).toBe(
      '{"type":"delta","text":"안녕\\n"}\n',
    );
  });
});

async function* chunksOf(...texts: string[]): AsyncGenerator<string> {
  for (const text of texts) yield text;
}

async function lines(source: AsyncIterable<string>): Promise<unknown[]> {
  const out: unknown[] = [];
  for await (const line of streamEvents(source)) out.push(JSON.parse(line));
  return out;
}

describe('streamEvents', () => {
  it('청크마다 delta 이벤트를 내보내고, 마지막에 정리된 코드를 done으로 보낸다', async () => {
    const events = await lines(chunksOf('const Card = () => null;', '\n'));

    expect(events).toEqual([
      { type: 'delta', text: 'const Card = () => null;' },
      { type: 'delta', text: '\n' },
      { type: 'done', code: 'const Card = () => null;\n\nrender(<Card />);' },
    ]);
  });

  it('done의 코드는 코드펜스를 제거한다', async () => {
    const events = await lines(chunksOf('```jsx\nconst A = () => null;\nrender(<A />);\n```'));

    expect(events.at(-1)).toEqual({
      type: 'done',
      code: 'const A = () => null;\nrender(<A />);',
    });
  });

  it('빈 청크는 delta로 보내지 않는다', async () => {
    const events = await lines(chunksOf('', 'x = 1;'));

    expect(events.filter((e) => (e as { type: string }).type === 'delta')).toHaveLength(1);
  });

  it('중간에 에러가 나면 지금까지의 delta 뒤에 error 이벤트를 보낸다', async () => {
    async function* failing(): AsyncGenerator<string> {
      yield 'const A';
      throw new Error('Gemini API error: 503');
    }

    const events = await lines(failing());

    expect(events).toEqual([
      { type: 'delta', text: 'const A' },
      {
        type: 'error',
        status: 503,
        error: 'API 서버가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.',
      },
    ]);
  });

  it('텍스트가 하나도 없이 끝나면 error 이벤트를 보낸다', async () => {
    const events = await lines(chunksOf());

    expect(events).toEqual([{ type: 'error', status: 500, error: '생성된 코드가 없습니다.' }]);
  });
});

describe('mapProviderError', () => {
  it('503이 들어간 메시지는 과부하 안내로 매핑한다', () => {
    expect(mapProviderError('Gemini API error: 503')).toEqual({
      status: 503,
      error: 'API 서버가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.',
    });
  });

  it('Anthropic의 Overloaded 메시지도 과부하 안내로 매핑한다', () => {
    expect(mapProviderError('Overloaded')).toEqual({
      status: 503,
      error: 'API 서버가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.',
    });
  });

  it('429가 들어간 메시지는 요청 과다 안내로 매핑한다', () => {
    expect(mapProviderError('Claude API error: 429')).toEqual({
      status: 429,
      error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.',
    });
  });

  it('알 수 없는 업스트림 메시지는 원문 대신 일반 안내로 바꾼다', () => {
    expect(mapProviderError('boom')).toEqual({
      status: 500,
      error: '생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
    });
  });

  it('JSON 파싱 오류가 업스트림 데이터 조각을 화면에 노출하지 않는다', () => {
    const error = new SyntaxError('JSON Parse error: Unexpected token in {"key":"AIza-secret"}');

    expect(mapProviderError(error).error).not.toContain('AIza-secret');
  });

  it('네트워크 오류 메시지에 URL(키 포함)이 있어도 노출하지 않는다', () => {
    const error = new Error('fetch failed: https://example.com/v1/models/m?key=AIza-secret');

    expect(mapProviderError(error).error).not.toContain('AIza-secret');
  });

  it('상태 코드만 담은 프로바이더 HTTP 오류는 그대로 돌려준다', () => {
    expect(mapProviderError('Claude API error: 401')).toEqual({
      status: 500,
      error: 'Claude API error: 401',
    });
    expect(mapProviderError('Gemini API error: 403').error).toBe('Gemini API error: 403');
  });

  it('UserFacingError는 사용자용 문구라서 그대로 돌려준다', () => {
    expect(mapProviderError(new UserFacingError('코드가 너무 깁니다.'))).toEqual({
      status: 500,
      error: '코드가 너무 깁니다.',
    });
  });
});

describe('잘못된 업스트림 데이터', () => {
  it('깨진 JSON 줄은 SyntaxError로 던진다', () => {
    expect(() => anthropicText('{not json')).toThrow(SyntaxError);
    expect(() => googleChunk('{not json')).toThrow(SyntaxError);
  });

  it('streamEvents는 깨진 JSON의 내용을 error 이벤트에 싣지 않는다', async () => {
    async function* broken(): AsyncGenerator<string> {
      yield 'const Card';
      anthropicText('{"secret":"AIza-secret"');
    }

    const events = await lines(broken());
    const last = events.at(-1) as { type: string; error: string };

    expect(last.type).toBe('error');
    expect(last.error).not.toContain('AIza-secret');
  });

  it('잘림, SAFETY 오류는 사용자용 한국어 문구(UserFacingError)다', () => {
    const truncated = JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'max_tokens' } });
    const safety = JSON.stringify({
      candidates: [{ content: { parts: [] }, finishReason: 'SAFETY' }],
    });

    expect(() => anthropicText(truncated)).toThrow(UserFacingError);
    expect(() => googleChunk(safety)).toThrow(UserFacingError);
  });
});

describe('toNdjsonBody', () => {
  async function readAll(body: ReadableStream<Uint8Array>): Promise<string> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let out = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      out += decoder.decode(value, { stream: true });
    }
    return out;
  }

  it('줄 생성기의 출력을 순서대로 바이트 스트림으로 내보낸다', async () => {
    async function* source(): AsyncGenerator<string> {
      yield 'a\n';
      yield '한글\n';
    }

    expect(await readAll(toNdjsonBody(source()))).toBe('a\n한글\n');
  });

  it('소비자가 취소하면 원본 생성기의 finally까지 정리된다', async () => {
    let cleaned = false;
    async function* source(): AsyncGenerator<string> {
      try {
        yield 'a\n';
        yield 'b\n';
      } finally {
        cleaned = true;
      }
    }
    const reader = toNdjsonBody(source()).getReader();
    await reader.read();

    await reader.cancel();

    expect(cleaned).toBe(true);
  });
});

describe('validateGenerateRequest', () => {
  const noEnv = { anthropic: undefined, google: undefined };

  it('provider를 생략하면 anthropic이고 클라이언트 키를 쓴다', () => {
    expect(validateGenerateRequest({ prompt: '버튼', apiKey: 'sk-1' }, noEnv)).toEqual({
      ok: true,
      prompt: '버튼',
      provider: 'anthropic',
      apiKey: 'sk-1',
    });
  });

  it('클라이언트 키가 .env 키보다 우선한다', () => {
    const result = validateGenerateRequest(
      { prompt: '버튼', apiKey: 'client', provider: 'google' },
      { anthropic: undefined, google: 'env' },
    );

    expect(result).toMatchObject({ ok: true, apiKey: 'client' });
  });

  it('클라이언트 키가 없으면 .env 키를 쓴다', () => {
    const result = validateGenerateRequest(
      { prompt: '버튼', provider: 'google' },
      { anthropic: undefined, google: 'env' },
    );

    expect(result).toMatchObject({ ok: true, apiKey: 'env', provider: 'google' });
  });

  it('키가 어디에도 없으면 400과 설정 안내를 돌려준다', () => {
    expect(validateGenerateRequest({ prompt: '버튼', provider: 'google' }, noEnv)).toEqual({
      ok: false,
      status: 400,
      error: 'API key is required. Set GOOGLE_API_KEY in .env or enter it manually.',
    });
    expect(validateGenerateRequest({ prompt: '버튼' }, noEnv)).toMatchObject({
      status: 400,
      error: expect.stringContaining('ANTHROPIC_API_KEY'),
    });
  });

  it('프롬프트가 없거나 문자열이 아니면 400', () => {
    for (const prompt of [undefined, '', 123, { a: 1 }]) {
      expect(validateGenerateRequest({ prompt, apiKey: 'k' }, noEnv)).toEqual({
        ok: false,
        status: 400,
        error: 'Prompt is required',
      });
    }
  });

  it('apiKey가 문자열이 아니면 키가 없는 것으로 본다', () => {
    const result = validateGenerateRequest({ prompt: '버튼', apiKey: { a: 1 } }, noEnv);

    expect(result).toMatchObject({ ok: false, status: 400 });
  });

  it('본문이 객체가 아니면 400', () => {
    for (const body of [null, 'text', 42, undefined]) {
      expect(validateGenerateRequest(body, noEnv)).toEqual({
        ok: false,
        status: 400,
        error: 'Invalid request body',
      });
    }
  });
});
