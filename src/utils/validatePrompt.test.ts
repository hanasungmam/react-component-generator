import { describe, it, expect } from 'vitest';
import { validatePrompt } from './validatePrompt';

describe('validatePrompt', () => {
  it('정확히 500자면 유효하다', () => {
    expect(validatePrompt('a'.repeat(500)).valid).toBe(true);
  });

  it('501자면 유효하지 않다', () => {
    expect(validatePrompt('a'.repeat(501)).valid).toBe(false);
  });

  it('유효하지 않으면 번역할 수 있는 오류 키를 돌려준다', () => {
    expect(validatePrompt('a'.repeat(501)).errorKey).toBe('prompt.tooLong');
  });

  it('유효하면 오류 키가 없다', () => {
    expect(validatePrompt('a'.repeat(500)).errorKey).toBeUndefined();
  });

  it('앞뒤 공백은 글자 수에 포함하지 않는다', () => {
    expect(validatePrompt(`  ${'a'.repeat(500)}  `).valid).toBe(true);
  });
});
