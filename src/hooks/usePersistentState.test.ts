import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePersistentState } from './usePersistentState';

describe('usePersistentState', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('저장된 값이 없으면 초기값을 돌려준다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    expect(result.current[0]).toBe('init');
  });

  it('저장된 값이 있으면 그 값으로 시작한다', () => {
    localStorage.setItem('k', JSON.stringify('saved'));
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    expect(result.current[0]).toBe('saved');
  });

  it('값을 바꾸면 localStorage에 저장한다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    act(() => result.current[1]('changed'));
    expect(JSON.parse(localStorage.getItem('k')!)).toBe('changed');
  });

  it('저장된 JSON이 손상되었으면 초기값으로 시작한다', () => {
    localStorage.setItem('k', '{broken');
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    expect(result.current[0]).toBe('init');
  });

  it('deserialize가 값을 거부하면 초기값으로 시작한다', () => {
    localStorage.setItem('k', JSON.stringify('unknown'));
    const { result } = renderHook(() =>
      usePersistentState<'a' | 'b'>('k', 'a', {
        deserialize: (raw) => {
          if (raw === 'a' || raw === 'b') return raw;
          throw new Error('invalid');
        },
      }),
    );
    expect(result.current[0]).toBe('a');
  });

  it('저장에 실패해도(용량 초과 등) 상태는 정상적으로 바뀐다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    act(() => result.current[1]('changed'));
    expect(result.current[0]).toBe('changed');
  });
});
