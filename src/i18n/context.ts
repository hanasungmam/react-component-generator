import { createContext, useContext } from 'react';
import { translate } from './translate';
import type { Params } from './translate';
import type { Lang, MessageKey } from './messages';

export interface I18nValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, params?: Params) => string;
}

// Provider 밖에서도 한국어로 동작하도록 기본값을 둔다. (기존 컴포넌트 테스트 호환)
export const I18nContext = createContext<I18nValue>({
  lang: 'ko',
  setLang: () => {},
  t: (key, params) => translate('ko', key, params),
});

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
