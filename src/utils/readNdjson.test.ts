import { describe, it, expect } from 'vitest';
import { readNdjson } from './readNdjson';

function streamOf(...chunks: Array<string | Uint8Array>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
      }
      controller.close();
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>) {
  const out: unknown[] = [];
  for await (const event of readNdjson(stream)) out.push(event);
  return out;
}

describe('readNdjson', () => {
  it('한 줄에 하나씩 JSON 이벤트를 순서대로 돌려준다', async () => {
    const result = await collect(
      streamOf('{"type":"delta","text":"a"}\n{"type":"done","code":"b"}\n'),
    );
    expect(result).toEqual([
      { type: 'delta', text: 'a' },
      { type: 'done', code: 'b' },
    ]);
  });

  it('청크 경계가 줄 중간에 걸쳐도 이어 붙여서 읽는다', async () => {
    const result = await collect(streamOf('{"type":"del', 'ta","text":"a"}\n{"type":"done"', ',"code":"b"}\n'));
    expect(result).toEqual([
      { type: 'delta', text: 'a' },
      { type: 'done', code: 'b' },
    ]);
  });

  it('멀티바이트 문자가 청크 경계에서 잘려도 깨지지 않는다', async () => {
    const bytes = new TextEncoder().encode('{"type":"delta","text":"한글"}\n');
    const result = await collect(streamOf(bytes.slice(0, 22), bytes.slice(22)));
    expect(result).toEqual([{ type: 'delta', text: '한글' }]);
  });

  it('소비자가 중간에 그만두면 원본 스트림을 취소한다', async () => {
    let cancelled = false;
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(encoder.encode('{"type":"delta","text":"a"}\n'));
      },
      cancel() {
        cancelled = true;
      },
    });

    const iterator = readNdjson(stream);
    await iterator.next();
    await iterator.return(undefined);

    expect(cancelled).toBe(true);
  });

  it('깨진 줄은 내용을 싣지 않은 일반 에러로 던진다', async () => {
    const stream = streamOf('{"type":"delta","text":"AIza-secret"\n');

    await expect(collect(stream)).rejects.toThrow('Invalid stream data');
    await expect(collect(streamOf('{"oops":"AIza-secret"\n'))).rejects.not.toThrow(/AIza-secret/);
  });

  it('빈 줄은 건너뛰고, 개행 없이 끝난 마지막 줄도 돌려준다', async () => {
    const result = await collect(streamOf('\n{"type":"delta","text":"a"}\n\n{"type":"done","code":"b"}'));
    expect(result).toEqual([
      { type: 'delta', text: 'a' },
      { type: 'done', code: 'b' },
    ]);
  });
});
