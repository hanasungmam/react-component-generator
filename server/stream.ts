// 스트리밍 응답 처리용 순수 함수들. 부수효과가 없어 단위 테스트가 가능하다.
import { stripCodeFences, ensureRenderCall } from './generator';

export type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; code: string }
  | { type: 'error'; error: string; status: number };

export type Provider = 'anthropic' | 'google';

/** 사용자에게 그대로 보여줘도 안전한 문구를 가진 에러. 그 외 에러 메시지는 화면에 노출하지 않는다. */
export class UserFacingError extends Error {}

export type GenerateRequest =
  | { ok: true; prompt: string; provider: Provider; apiKey: string }
  | { ok: false; status: 400; error: string };

/** 요청 본문을 검증하고 사용할 키를 정한다. 클라이언트가 보낸 키가 .env 키보다 우선한다. */
export function validateGenerateRequest(
  body: unknown,
  envKeys: Record<Provider, string | undefined>,
): GenerateRequest {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, status: 400, error: 'Invalid request body' };
  }
  const { prompt, apiKey, provider: rawProvider } = body as Record<string, unknown>;
  const provider: Provider = rawProvider === 'google' ? 'google' : 'anthropic';

  const resolvedKey = (typeof apiKey === 'string' && apiKey) || envKeys[provider];
  if (!resolvedKey) {
    return {
      ok: false,
      status: 400,
      error: `API key is required. Set ${provider === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'GOOGLE_API_KEY'} in .env or enter it manually.`,
    };
  }
  if (typeof prompt !== 'string' || !prompt) {
    return { ok: false, status: 400, error: 'Prompt is required' };
  }
  return { ok: true, prompt, provider, apiKey: resolvedKey };
}

/** 줄 생성기를 응답 본문(바이트 스트림)으로 바꾼다. 소비자가 취소하면 생성기를 정리한다. */
export function toNdjsonBody(lines: AsyncGenerator<string>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await lines.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(value));
    },
    async cancel() {
      await lines.return(undefined);
    },
  });
}

/** SSE 본문에서 `data:` 줄의 페이로드만 순서대로 꺼낸다. */
export async function* readSseData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const parseLine = (rawLine: string): string | null => {
    const line = rawLine.replace(/\r$/, '');
    if (!line.startsWith('data:')) return null;
    const data = line.slice(5).trim();
    return data === '' || data === '[DONE]' ? null : data;
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newline: number;
      while ((newline = buffer.indexOf('\n')) !== -1) {
        const data = parseLine(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        if (data !== null) yield data;
      }
    }
    const last = parseLine(buffer + decoder.decode());
    if (last !== null) yield last;
  } finally {
    // 소비자가 중간에 그만둬도 업스트림 연결을 닫아 토큰 소비를 멈춘다.
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

const TRUNCATED_MESSAGE = '생성된 코드가 너무 길어 잘렸습니다. 더 간단한 컴포넌트를 요청해주세요.';
const GENERIC_ERROR = '생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';

/** Anthropic 스트림 이벤트에서 텍스트 조각을 꺼낸다. error 이벤트는 던진다. */
export function anthropicText(data: string): string {
  const event = JSON.parse(data) as {
    type?: string;
    delta?: { type?: string; text?: string; stop_reason?: string };
    error?: { message?: string };
  };
  if (event.type === 'error') {
    throw new Error(event.error?.message ?? 'Claude stream error');
  }
  if (event.type === 'message_delta' && event.delta?.stop_reason === 'max_tokens') {
    throw new UserFacingError(TRUNCATED_MESSAGE);
  }
  if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
    return event.delta.text ?? '';
  }
  return '';
}

/** Gemini 스트림 청크에서 텍스트 조각을 꺼낸다. 잘림(MAX_TOKENS)이나 비정상 종료는 던진다. */
export function googleChunk(data: string): string {
  const chunk = JSON.parse(data) as {
    error?: { message?: string };
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
  };
  if (chunk.error) throw new Error(chunk.error.message ?? 'Gemini stream error');

  const candidate = chunk.candidates?.[0];
  const reason = candidate?.finishReason;
  if (reason === 'MAX_TOKENS') throw new UserFacingError(TRUNCATED_MESSAGE);
  // STOP은 정상 종료다. 그 외(SAFETY 등)는 불완전한 응답이다.
  if (reason && reason !== 'STOP') {
    throw new UserFacingError(
      `모델이 응답 생성을 중단했습니다 (${reason}). 요청을 바꿔 다시 시도해주세요.`,
    );
  }
  return candidate?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
}

/** 클라이언트로 보낼 이벤트를 NDJSON 한 줄로 직렬화한다. */
export function encodeEvent(event: StreamEvent): string {
  return `${JSON.stringify(event)}\n`;
}

/**
 * 모델이 내보내는 텍스트 조각을 클라이언트용 NDJSON 줄로 바꾼다.
 * 조각마다 delta, 끝나면 정리된 전체 코드를 done으로, 실패하면 error를 보낸다.
 */
export async function* streamEvents(chunks: AsyncIterable<string>): AsyncGenerator<string> {
  let full = '';
  try {
    for await (const text of chunks) {
      if (!text) continue;
      full += text;
      yield encodeEvent({ type: 'delta', text });
    }
    if (!full.trim()) throw new UserFacingError('생성된 코드가 없습니다.');
    yield encodeEvent({ type: 'done', code: ensureRenderCall(stripCodeFences(full)) });
  } catch (err) {
    yield encodeEvent({ type: 'error', ...mapProviderError(err) });
  }
}

// 메시지 문자열의 상태 코드(503, 429)로 분기한다. 프로바이더 에러 메시지에서 상태 코드를 빼면 안 된다.
// 화면에 보여도 되는 것은 우리가 만든 문구(UserFacingError)와 상태 코드만 담은 HTTP 오류뿐이다.
// 그 외(JSON 파싱 오류, 네트워크 오류 등)는 업스트림 데이터나 URL(키 포함)이 섞일 수 있어 일반 안내로 바꾼다.
const SAFE_HTTP_ERROR = /^(Claude|Gemini) API error: \d{3}$/;

export function mapProviderError(err: unknown): { status: number; error: string } {
  if (err instanceof UserFacingError) return { status: 500, error: err.message };

  const message = err instanceof Error ? err.message : String(err);
  // 스트림 중간에 오는 Anthropic 과부하 오류(overloaded_error)는 상태 코드 없이 "Overloaded"만 온다.
  if (message.includes('503') || /overloaded/i.test(message)) {
    return {
      status: 503,
      error: 'API 서버가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.',
    };
  }
  if (message.includes('429')) {
    return { status: 429, error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' };
  }
  if (SAFE_HTTP_ERROR.test(message)) return { status: 500, error: message };
  return { status: 500, error: GENERIC_ERROR };
}
