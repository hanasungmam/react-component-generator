export type Lang = 'ko' | 'en';

export const LANGS: Lang[] = ['ko', 'en'];

export const ko = {
  'app.title': 'React 컴포넌트 생성기',
  'status.label': '현재 작업 상태',
  'status.provider': '{provider} 사용 중',
  'status.count': '컴포넌트 {count}개',
  'lang.label': '언어 선택',

  'win.new': '새 컴포넌트',
  'win.settings': '설정',
  'win.mine': '내 컴포넌트',
  'win.generating': '생성 중',
  'section.generate': '컴포넌트 생성',
  'section.settings': '실행 설정',
  'section.results': '생성 결과',

  'settings.provider': 'AI 제공자',
  'settings.apiKey': 'API 키',
  'settings.show': '보기',
  'settings.hide': '숨기기',
  'settings.keyPlaceholderEnv': '서버 키 사용 중 (직접 입력으로 덮어쓰기 가능)',
  'settings.keyNote': '입력한 키는 이 브라우저에 저장됩니다. 공용 PC에서는 사용 후 지워주세요.',
  'settings.keyReady': '.env 키가 연결되어 있습니다.',
  'settings.keyMissing': '직접 입력하거나 서버 환경변수를 설정하세요.',
  'alert.keyRequired': '{provider} API 키를 입력하거나 .env에 설정해주세요.',

  'prompt.heading': '무엇을 만들까요?',
  'prompt.placeholder':
    '예: 고객 목록 테이블 위에 들어갈 검색 필터 바를 만들어줘. 상태, 담당자, 날짜 범위 필터가 필요해.',
  'prompt.ariaLabel': '컴포넌트 요청',
  'prompt.hint': 'Ctrl + Enter로도 생성할 수 있어요.',
  'prompt.generate': '컴포넌트 생성',
  'prompt.generating': '생성 중...',
  'prompt.recent': '최근 프롬프트',
  'prompt.examples': '예시 프롬프트',
  'prompt.tooLong': '프롬프트는 {max}자 이하로 입력해주세요.',

  'results.header': '생성된 컴포넌트 {count}개',
  'results.clearAll': '전체 삭제',
  'results.emptyTitle': '아직 만든 컴포넌트가 없습니다.',
  'results.emptyHint': '위 입력창에 요청을 쓰고 컴포넌트 생성을 눌러보세요.',
  'results.loading': '컴포넌트를 생성하고 있습니다...',

  'card.created': '{time} 생성',
  'card.refresh': '미리보기 새로고침',
  'card.regenerate': '재생성',
  'card.remove': '삭제',
  'card.tabPreview': '미리보기',
  'card.tabCode': '코드',
  'code.copy': '복사',
  'code.copied': '복사됨!',
} as const;

export type MessageKey = keyof typeof ko;

export const en: Record<MessageKey, string> = {
  'app.title': 'React Component Generator',
  'status.label': 'Current status',
  'status.provider': 'Using {provider}',
  'status.count': 'Components: {count}',
  'lang.label': 'Choose language',

  'win.new': 'New component',
  'win.settings': 'Settings',
  'win.mine': 'My components',
  'win.generating': 'Generating',
  'section.generate': 'Generate component',
  'section.settings': 'Run settings',
  'section.results': 'Results',

  'settings.provider': 'AI provider',
  'settings.apiKey': 'API key',
  'settings.show': 'Show',
  'settings.hide': 'Hide',
  'settings.keyPlaceholderEnv': 'Using server key (enter your own to override)',
  'settings.keyNote': 'Your key is saved in this browser. Clear it after use on a shared PC.',
  'settings.keyReady': 'The .env key is connected.',
  'settings.keyMissing': 'Enter a key or set a server environment variable.',
  'alert.keyRequired': 'Enter a {provider} API key or set it in .env.',

  'prompt.heading': 'What do you want to build?',
  'prompt.placeholder':
    'e.g. Build a search filter bar for a customer table with status, assignee, and date range filters.',
  'prompt.ariaLabel': 'Component request',
  'prompt.hint': 'You can also press Ctrl + Enter.',
  'prompt.generate': 'Generate component',
  'prompt.generating': 'Generating...',
  'prompt.recent': 'Recent prompts',
  'prompt.examples': 'Example prompts',
  'prompt.tooLong': 'Keep your prompt to {max} characters or fewer.',

  'results.header': 'Generated components ({count})',
  'results.clearAll': 'Delete all',
  'results.emptyTitle': 'No components yet.',
  'results.emptyHint': 'Describe what you need above and press Generate component.',
  'results.loading': 'Generating your component...',

  'card.created': 'Created {time}',
  'card.refresh': 'Refresh preview',
  'card.regenerate': 'Regenerate',
  'card.remove': 'Delete',
  'card.tabPreview': 'Preview',
  'card.tabCode': 'Code',
  'code.copy': 'Copy',
  'code.copied': 'Copied!',
};

export const messages: Record<Lang, Record<MessageKey, string>> = { ko, en };

/** 예시 프롬프트는 AI 입력이므로 번역이 아니라 언어별로 따로 둔다. */
export const EXAMPLES: Record<Lang, string[]> = {
  ko: [
    'SaaS 관리자용 KPI 카드 3개. 매출, 활성 사용자, 전환율을 비교 가능한 형태로 표시',
    '설정 페이지의 알림 토글 패널. 이메일, 슬랙, 주간 리포트 옵션 포함',
    '검색 필터 바. 상태, 담당자, 날짜 범위를 선택하고 결과 수를 보여주는 UI',
    '온보딩 체크리스트. 5단계 진행률과 완료/대기 상태를 보여주는 카드',
    '요금제 비교 카드 3개. 추천 플랜을 강조하고 CTA 버튼 포함',
    '테이블 행 상세보기 패널. 선택한 고객의 기본 정보와 최근 활동 표시',
  ],
  en: [
    'Three KPI cards for a SaaS admin: revenue, active users, and conversion rate, easy to compare',
    'A notification toggle panel for a settings page with email, Slack, and weekly report options',
    'A search filter bar with status, assignee, and date range selectors and a result count',
    'An onboarding checklist card showing 5-step progress with done and pending states',
    'Three pricing plan cards that highlight the recommended plan and include a CTA button',
    'A table row detail panel showing the selected customer profile and recent activity',
  ],
};
