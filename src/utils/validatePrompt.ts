import type { MessageKey } from '../i18n/messages';

export interface PromptValidation {
  valid: boolean;
  /** 화면에서 번역해 보여줄 문구 키. 문구 자체는 언어에 따라 달라지므로 키만 돌려준다. */
  errorKey?: MessageKey;
}

export const PROMPT_MAX_LENGTH = 500;

export function validatePrompt(prompt: string): PromptValidation {
  if (prompt.trim().length <= PROMPT_MAX_LENGTH) {
    return { valid: true };
  }
  return { valid: false, errorKey: 'prompt.tooLong' };
}
