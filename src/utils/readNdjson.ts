import type { StreamEvent } from '../types';

// 서버 응답이 깨졌을 때 파서의 원문 메시지(데이터 조각이 섞일 수 있음)를 화면에 노출하지 않는다.
function parseEvent(line: string): StreamEvent {
  try {
    return JSON.parse(line) as StreamEvent;
  } catch {
    throw new Error('Invalid stream data');
  }
}

/** NDJSON 스트림(한 줄에 JSON 하나)을 이벤트 단위로 읽는다. */
export async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncGenerator<StreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newline: number;
      while ((newline = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (line) yield parseEvent(line);
      }
    }
    const last = (buffer + decoder.decode()).trim();
    if (last) yield parseEvent(last);
  } finally {
    // 소비자가 중간에 그만두거나 던져도 연결을 닫는다.
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
