export const HISTORY_MAX = 20;

/** 프롬프트를 최신순 히스토리에 추가한다. 중복은 맨 앞으로 옮기고 최대 개수를 지킨다. */
export function addToHistory(history: string[], prompt: string, max = HISTORY_MAX): string[] {
  const trimmed = prompt.trim();
  if (!trimmed) return history;
  return [trimmed, ...history.filter((item) => item !== trimmed)].slice(0, max);
}
