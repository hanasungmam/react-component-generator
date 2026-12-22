export type Provider = 'anthropic' | 'google';

/** 서버가 `/api/generate/stream`으로 보내는 NDJSON 이벤트. */
export type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; code: string }
  | { type: 'error'; error: string; status: number };

export interface GeneratedComponent {
  id: string;
  prompt: string;
  code: string;
  createdAt: Date;
}
