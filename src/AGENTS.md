# src/AGENTS.md

## Module Context

React 19 프런트엔드. 서버가 돌려준 코드를 react-live로 같은 DOM에서 실행해 미리보기를 그린다. 서버와는 `fetch('/api/...')`로만 통신하며 Vite 프록시를 거친다.

## Tech Stack and Constraints

- 스타일은 `App.css`와 `index.css`의 일반 CSS를 쓴다. CSS 프레임워크나 CSS-in-JS를 추가하지 않는다.
- 웹폰트(Pretendard, 네오둥근모)는 `index.html`의 CDN 링크로 불러온다. 폰트 변수는 `index.css`의 `--font-pixel`, `--font-text`, `--font-code`에 있다.
- 색과 간격은 `index.css`의 `:root` 변수(`--ink`, `--platinum`, `--hi` 등)를 쓰고, 값을 직접 쓰지 않는다.

## Implementation Patterns

- 창 형태 UI는 `.win` > `.win-title` + `.win-body` 구조를 재사용한다. 버튼은 `.btn`에 `--primary`, `--danger`, `--square` 변형을 붙인다.
- 서버 호출은 `hooks/useComponentGenerator.ts`에만 둔다. 컴포넌트에서 직접 `/api/generate/stream`을 부르지 않는다.
- 생성 중인 컴포넌트는 훅의 `draft`(저장하지 않음)로 보여준다. 완료되면 같은 `id`로 `components`에 확정되어 `ComponentCard`가 유지되고, `streaming` prop이 꺼지는 순간 코드 탭에서 미리보기 탭으로 넘어간다. 확정할 때 `id`를 바꾸면 카드가 새로 만들어져 전환이 끊긴다. (근거: `hooks/useComponentGenerator.ts`, `components/ComponentCard.tsx`) (설정 조회 `/api/config`는 `App.tsx`가 예외적으로 호출한다.)

## Testing Strategy

```bash
bun run test src/components/PromptInput.test.tsx
```

- 테스트는 `@testing-library/react`와 `user-event`를 쓰고, 환경은 jsdom이다. (근거: `vite.config.ts:17-19`)
- 훅(`useComponentGenerator`)과 카드(`ComponentCard`)의 스트리밍 동작, NDJSON 리더(`utils/readNdjson`)에 테스트가 있다. `LivePreview`, `CodeView`는 아직 없다.

## Local Golden Rules

- Hard constraint: 생성된 컴포넌트는 iframe이 아니라 `.preview-render` 안에서 앱과 같은 DOM, 같은 CSS 스코프로 렌더링된다. 따라서 `App.css`, `index.css`에 `button`, `h2`, `p` 같은 요소 선택자를 새로 추가하지 않는다. 생성물의 스타일이 깨진다. 항상 클래스 선택자를 쓴다. (근거: `components/LivePreview.tsx:10-14`)
- Do: 생성 버튼의 접근 가능한 이름 `컴포넌트 생성`, 로딩 중 이름 `생성 중...`을 바꾸면 테스트도 함께 고친다. (근거: `components/PromptInput.test.tsx:9`, `components/PromptInput.test.tsx:27`)
- Don't: `PromptInput` 안에 `textbox` 역할 요소(input, textarea)를 추가하지 않는다. 테스트가 `getByRole('textbox')` 하나만 기대한다. (근거: `components/PromptInput.test.tsx:17`)
- Don't: 프로바이더 기본값을 서버와 따로 바꾸지 않는다. 화면 초기값은 `google`, 서버 기본값은 `anthropic`이다. 변경 시 양쪽을 확인한다. (근거: `App.tsx:17`)
- Do: 새로고침 후에도 유지할 상태는 `hooks/usePersistentState`와 `utils/storageKeys`의 `STORAGE_KEYS`를 쓴다. `localStorage`를 컴포넌트에서 직접 읽고 쓰지 않는다. 손상된 JSON, 용량 초과, 접근 차단을 이 훅이 한 곳에서 처리한다. (근거: `hooks/usePersistentState.ts`)
- Do: 저장된 값은 반드시 `deserialize`로 형식을 검증한다. 사용자가 직접 고치거나 이전 버전이 남긴 값이 들어올 수 있고, `createdAt`처럼 JSON을 거치면 타입이 바뀌는 값(Date -> 문자열)도 있다. (근거: `hooks/useComponentGenerator.ts`의 `deserializeComponents`)
- Do: API 키는 Provider별로 따로 저장한다(`rcg:api-keys`). 화면에는 저장 사실을 안내하는 문구가 있으므로 저장 방식을 바꾸면 문구도 함께 고친다. (근거: `App.tsx`의 `key-note`)
- Do: 화면에 보이는 문구는 `useI18n()`의 `t('키')`로 쓰고, 새 키는 `i18n/messages.ts`의 `ko`와 `en`에 함께 추가한다. 한쪽만 추가하면 `i18n/translate.test.ts`의 키·자리표시자 일관성 테스트가 실패한다. 컴포넌트에 한글/영문 문구를 직접 쓰지 않는다.
- Do: 순수 함수(`utils/`)는 문구를 직접 돌려주지 않고 `errorKey` 같은 키를 돌려준다. 번역은 화면에서 한다. (근거: `utils/validatePrompt.ts`)
- Do: AI에 보내는 입력인 예시 프롬프트는 번역하지 않고 `EXAMPLES[lang]`에 언어별로 따로 둔다.
- Don't: 서버가 돌려주는 오류 문구(`server/index.ts`의 한국어 메시지)는 아직 번역되지 않는다. 화면에 그대로 보인다는 점을 염두에 둔다. (근거: `server/index.ts:196`, `server/index.ts:203`)
- Don't: API 키, 프롬프트 기록 등 저장 값을 `console.log`나 에러 메시지에 출력하지 않는다.
- Do: 모션은 `prefers-reduced-motion`에서 꺼져야 한다. 새 애니메이션을 추가해도 `index.css` 하단의 전역 규칙이 적용되는지 확인한다.
