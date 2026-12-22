export interface PromptValidation {
  valid: boolean;
  error?: string;
}

export const PROMPT_MAX_LENGTH = 500;

export function validatePrompt(prompt: string): PromptValidation {
  if (prompt.trim().length <= PROMPT_MAX_LENGTH) {
    return { valid: true };
  }
  return { valid: false, error: `프롬프트는 ${PROMPT_MAX_LENGTH}자 이하로 입력해주세요.` };
}
