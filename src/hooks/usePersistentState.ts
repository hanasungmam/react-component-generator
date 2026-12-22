import { useState, useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';

interface Options<T> {
  /** 저장된 JSON을 T로 검증/복원한다. 형식이 틀리면 throw하면 초기값을 쓴다. */
  deserialize?: (raw: unknown) => T;
}

function read<T>(key: string, initial: T, deserialize?: (raw: unknown) => T): T {
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) return initial;
    const raw: unknown = JSON.parse(stored);
    return deserialize ? deserialize(raw) : (raw as T);
  } catch {
    // 손상된 JSON, 검증 실패, 접근 차단(사생활 보호 모드 등)은 초기값으로 되돌린다.
    return initial;
  }
}

/** useState와 같은 인터페이스로, 값을 localStorage에 저장하고 새로고침 후 복원한다. */
export function usePersistentState<T>(
  key: string,
  initial: T,
  options?: Options<T>,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => read(key, initial, options?.deserialize));

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 용량 초과 등으로 저장에 실패해도 화면 동작은 계속 유지한다.
    }
  }, [key, value]);

  return [value, setValue];
}
