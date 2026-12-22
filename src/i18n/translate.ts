import { messages } from './messages';
import type { Lang, MessageKey } from './messages';

export type Params = Record<string, string | number>;

/** 문구를 찾아 {이름} 자리표시자를 params 값으로 바꾼다. 값이 없으면 자리표시자를 남긴다. */
export function translate(lang: Lang, key: MessageKey, params?: Params): string {
  return messages[lang][key].replace(/\{(\w+)\}/g, (match, name: string) =>
    params && name in params ? String(params[name]) : match,
  );
}
