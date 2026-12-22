import { useLayoutEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { usePersistentState } from '../hooks/usePersistentState';
import { STORAGE_KEYS } from '../utils/storageKeys';
import { I18nContext } from './context';
import type { I18nValue } from './context';
import { translate } from './translate';
import type { Lang } from './messages';

function deserializeLang(raw: unknown): Lang {
  if (raw === 'ko' || raw === 'en') return raw;
  throw new Error('invalid language');
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = usePersistentState<Lang>(STORAGE_KEYS.language, 'ko', {
    deserialize: deserializeLang,
  });

  // 스크린 리더와 브라우저 번역 기능이 문서 언어를 알 수 있게 한다.
  // 첫 화면이 그려지기 전에 반영해야 저장된 언어와 다른 lang이 잠깐 노출되지 않는다.
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18nValue>(
    () => ({ lang, setLang, t: (key, params) => translate(lang, key, params) }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
