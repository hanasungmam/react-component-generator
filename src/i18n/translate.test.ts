import { describe, it, expect } from 'vitest';
import { translate } from './translate';
import { ko, en, EXAMPLES } from './messages';

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe('translate', () => {
  it('선택한 언어의 문구를 돌려준다', () => {
    expect(translate('ko', 'prompt.generate')).toBe('컴포넌트 생성');
    expect(translate('en', 'prompt.generate')).toBe('Generate component');
  });

  it('{이름} 자리표시자를 값으로 바꾼다', () => {
    expect(translate('ko', 'status.count', { count: 3 })).toBe('컴포넌트 3개');
    expect(translate('en', 'status.count', { count: 3 })).toBe('Components: 3');
  });

  it('영어 개수 문구는 1개일 때도 어색하지 않다(단수/복수 구분이 필요 없는 표현)', () => {
    expect(translate('en', 'status.count', { count: 1 })).toBe('Components: 1');
    expect(translate('en', 'results.header', { count: 1 })).toBe('Generated components (1)');
  });

  it('숫자 값도 문구에 채운다', () => {
    expect(translate('en', 'prompt.tooLong', { max: 500 })).toBe(
      'Keep your prompt to 500 characters or fewer.',
    );
  });

  it('값이 주어지지 않은 자리표시자는 그대로 남긴다', () => {
    expect(translate('ko', 'status.count')).toBe('컴포넌트 {count}개');
  });
});

describe('문구 사전 일관성', () => {
  it('영어 사전은 한국어 사전과 같은 키를 가진다', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ko).sort());
  });

  it('두 언어의 같은 키는 같은 자리표시자를 가진다', () => {
    for (const key of Object.keys(ko) as (keyof typeof ko)[]) {
      expect(placeholders(en[key]), key).toEqual(placeholders(ko[key]));
    }
  });

  it('비어 있는 문구가 없다', () => {
    for (const text of [...Object.values(ko), ...Object.values(en)]) {
      expect(text.trim()).not.toBe('');
    }
  });

  it('예시 프롬프트는 언어별로 같은 개수다', () => {
    expect(EXAMPLES.en).toHaveLength(EXAMPLES.ko.length);
  });
});
