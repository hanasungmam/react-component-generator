// localStorage 키 모음. 다른 앱과 겹치지 않도록 접두어를 붙인다.
export const STORAGE_KEYS = {
  apiKeys: 'rcg:api-keys',
  provider: 'rcg:provider',
  promptHistory: 'rcg:prompt-history',
  components: 'rcg:components',
  language: 'rcg:language',
} as const;
