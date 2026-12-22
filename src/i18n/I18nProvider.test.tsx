import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, render, act } from '@testing-library/react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { I18nProvider } from './I18nProvider';
import { useI18n } from './context';

const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider>{children}</I18nProvider>;

describe('I18nProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
  });

  it('Provider 밖에서는 한국어로 동작한다', () => {
    const { result } = renderHook(() => useI18n());
    expect(result.current.lang).toBe('ko');
    expect(result.current.t('prompt.generate')).toBe('컴포넌트 생성');
  });

  it('저장된 언어가 없으면 한국어로 시작한다', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.lang).toBe('ko');
  });

  it('저장된 언어로 시작한다', () => {
    localStorage.setItem('rcg:language', JSON.stringify('en'));
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.lang).toBe('en');
    expect(result.current.t('prompt.generate')).toBe('Generate component');
  });

  it('저장된 값이 지원하지 않는 언어면 한국어로 시작한다', () => {
    localStorage.setItem('rcg:language', JSON.stringify('fr'));
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.lang).toBe('ko');
  });

  it('언어를 바꾸면 문구가 바뀐다', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    act(() => result.current.setLang('en'));
    expect(result.current.t('results.clearAll')).toBe('Delete all');
  });

  it('언어를 바꾸면 선택이 저장된다', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    act(() => result.current.setLang('en'));
    expect(JSON.parse(localStorage.getItem('rcg:language')!)).toBe('en');
  });

  it('저장된 언어가 첫 렌더 직후(자식의 effect 실행 전)에 문서 lang 속성에 반영된다', () => {
    localStorage.setItem('rcg:language', JSON.stringify('en'));
    let langSeenByChild = '';
    function Probe() {
      useEffect(() => {
        langSeenByChild = document.documentElement.lang;
      }, []);
      return null;
    }

    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );

    expect(langSeenByChild).toBe('en');
  });

  it('언어를 바꾸면 문서의 lang 속성도 바뀐다', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(document.documentElement.lang).toBe('ko');
    act(() => result.current.setLang('en'));
    expect(document.documentElement.lang).toBe('en');
  });
});
