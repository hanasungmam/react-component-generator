import { useState, useCallback, useEffect, useRef } from 'react';
import type { GeneratedComponent, Provider } from '../types';
import { usePersistentState } from './usePersistentState';
import { STORAGE_KEYS } from '../utils/storageKeys';
import { readNdjson } from '../utils/readNdjson';

/** 저장된 JSON(createdAt이 문자열)을 검증하고 GeneratedComponent[]로 복원한다. */
function deserializeComponents(raw: unknown): GeneratedComponent[] {
  if (!Array.isArray(raw)) throw new Error('invalid components');
  return raw.map((item) => {
    if (
      typeof item?.id !== 'string' ||
      typeof item?.prompt !== 'string' ||
      typeof item?.code !== 'string' ||
      typeof item?.createdAt !== 'string' ||
      Number.isNaN(Date.parse(item.createdAt))
    ) {
      throw new Error('invalid component');
    }
    return { ...item, createdAt: new Date(item.createdAt) };
  });
}

interface UseComponentGeneratorReturn {
  components: GeneratedComponent[];
  /** 스트리밍 중인 컴포넌트(코드가 도착하는 대로 갱신). 없으면 null. */
  draft: GeneratedComponent | null;
  isLoading: boolean;
  error: string | null;
  generate: (prompt: string, apiKey: string | undefined, provider: Provider) => Promise<void>;
  removeComponent: (id: string) => void;
  clearAll: () => void;
}

export function useComponentGenerator(): UseComponentGeneratorReturn {
  const [components, setComponents] = usePersistentState<GeneratedComponent[]>(
    STORAGE_KEYS.components,
    [],
    { deserialize: deserializeComponents },
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 생성 중인 컴포넌트. 저장하지 않고 화면에만 보여준다.
  const [draft, setDraft] = useState<GeneratedComponent | null>(null);

  // 진행 중인 요청. 중복 호출을 막고, 언마운트 시 취소하는 데 쓴다.
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const generate = useCallback(async (prompt: string, apiKey: string | undefined, provider: Provider) => {
    if (abortRef.current) return;
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);
    setDraft(null);

    let frame: number | null = null;

    try {
      const res = await fetch('/api/generate/stream', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, ...(apiKey && { apiKey }), provider }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to generate component');
      }
      if (!res.body) throw new Error('Stream ended unexpectedly');

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const createdAt = new Date();
      let code = '';
      let finished = false;

      // 청크마다 렌더하면 저장된 카드까지 매번 다시 그려진다. 프레임당 한 번만 화면에 반영한다.
      const flushDraft = () => {
        frame = null;
        setDraft({ id, prompt, code, createdAt });
      };

      for await (const event of readNdjson(res.body)) {
        if (event.type === 'delta') {
          code += event.text;
          if (frame === null) frame = requestAnimationFrame(flushDraft);
        } else if (event.type === 'error') {
          throw new Error(event.error);
        } else {
          // 같은 id로 확정해야 화면의 카드가 유지되어 탭이 자연스럽게 전환된다.
          // draft도 같은 시점에 비워야 같은 id의 카드가 한 프레임이라도 두 장 보이지 않는다.
          // 예약된 프레임 갱신이 남아 있으면 draft를 되살리므로 먼저 취소한다.
          if (frame !== null) cancelAnimationFrame(frame);
          frame = null;
          setComponents((prev) => [{ id, prompt, code: event.code, createdAt }, ...prev]);
          setDraft(null);
          finished = true;
        }
      }

      if (!finished) throw new Error('Stream ended unexpectedly');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
    } finally {
      if (frame !== null) cancelAnimationFrame(frame);
      abortRef.current = null;
      setDraft(null);
      setIsLoading(false);
    }
  }, [setComponents]);

  const removeComponent = useCallback((id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
  }, [setComponents]);

  const clearAll = useCallback(() => {
    setComponents([]);
  }, [setComponents]);

  return { components, draft, isLoading, error, generate, removeComponent, clearAll };
}
