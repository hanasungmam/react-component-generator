import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useComponentGenerator } from './useComponentGenerator';

const KEY = 'rcg:components';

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
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ code: 'render(<b />);' }) }),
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

  it('전체 삭제하면 저장된 목록도 비워진다', async () => {
    localStorage.setItem(KEY, JSON.stringify([stored]));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => result.current.clearAll());

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual([]);
    });
  });
});
