# AGENTS.md

프로젝트 소개, 설치, 실행 방법은 README.md를 따른다. 이 파일은 에이전트 전용 지침만 다룬다.

## Operational Commands

패키지 매니저는 `bun` 고정이다 (`bun.lock` 존재). npm, yarn, pnpm을 쓰지 않는다.

```bash
bun install                 # 의존성 설치
bun run dev                 # API 서버(3002) + Vite(5173) 동시 실행
bun run test                # 전체 테스트 (vitest run)
bun run test server/generator.test.ts   # 단일 파일 테스트
bun run lint                # ESLint
bun run build               # tsc -b && vite build (타입 검사 포함)
```

- 테스트는 반드시 `bun run test`로 실행한다. `bun test`는 Bun 내장 러너를 호출해 `vitest.config` 설정(jsdom, setupFiles)이 적용되지 않는다. (근거: `package.json:12`, `vite.config.ts:16-21`)
- 변경 후 완료 보고 전에 `bun run lint`, `bun run test`, `bun run build`를 모두 통과시킨다.

## Golden Rules

### Immutable

- **API 키 경계:** `.env`의 `ANTHROPIC_API_KEY`, `GOOGLE_API_KEY` 값은 서버 밖으로 나가면 안 된다. 클라이언트에는 보유 여부(boolean)만 내려준다. (근거: `server/index.ts:59-62`, `server/index.ts:147-156`)
- **민감 파일은 읽거나 수정하지 않는다.** `.env`, `.env.*`, `*.local`, 이름에 `credential`/`secret`이 들어간 파일, 키·인증서(`*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, `id_ed25519*`), `.ssh/`, `.aws/`, `.npmrc`, `.netrc`가 대상이다. `cat`, `grep` 등 Bash로 우회해 내용을 열람하는 것도 금지다. 차단되면 다른 도구나 스크립트로 우회하지 말고 사용자에게 알린다. 환경변수 값이 필요하면 사용자에게 설정 여부만 확인한다. (근거: `.claude/settings.json`의 `permissions.deny`)
- **Google 키가 URL 쿼리에 포함된다.** 요청 URL을 로그, 에러 메시지, 응답에 출력하지 않는다. (근거: `server/index.ts:99`)
- **생성 코드는 `render(...)` 호출이 필수다.** 미리보기는 react-live `noInline` 모드라 `render(<X />)`가 없으면 아무것도 그려지지 않는다. 이 계약은 서버 시스템 프롬프트, `ensureRenderCall`, `LivePreview`가 함께 지킨다. (근거: `src/components/LivePreview.tsx:10`, `server/generator.ts:12-24`, `server/index.ts:11-12`)
- **생성 코드는 import 문과 TypeScript 문법을 쓸 수 없다.** react-live가 그대로 실행하기 때문이다. 시스템 프롬프트의 규칙을 완화하지 않는다. (근거: `server/index.ts:11`, `server/index.ts:20`)

### Do's and Don'ts

- Do: 서버 포트를 바꾸면 `server/index.ts:139`와 `vite.config.ts:11`의 프록시 대상을 함께 바꾼다. 두 값이 따로 하드코딩되어 있다.
- Do: 새 프로바이더 로직을 추가하면 Google 경로에만 있는 방어(모델 폴백, `MAX_TOKENS` 감지)를 새 경로에도 적용할지 판단한다. 현재 Anthropic 경로에는 없다. (근거: `server/index.ts:5`, `server/index.ts:123`, `server/index.ts:134-136`)
- Don't: 프로바이더 에러 메시지에서 HTTP 상태 코드(`503`, `429`)를 빼지 않는다. 라우트의 에러 분기가 메시지 문자열 `includes('503' | '429')`에 의존한다. (근거: `server/index.ts:85`, `server/index.ts:112`, `server/index.ts:194-206`)
- Don't: 프로바이더 기본값을 한쪽만 바꾸지 않는다. 서버 기본값은 `anthropic`, 화면 초기값은 `google`으로 다르다. (근거: `server/index.ts:161`, `src/App.tsx:17`)
- Don't: 테스트에서 `server/index.ts`를 import하지 않는다. import 즉시 `Bun.serve`가 포트 3002에서 실행된다. 테스트할 로직은 부수효과 없는 모듈(`generator.ts`, `fallback.ts`)로 분리한다. (근거: `server/index.ts:138`, `server/generator.ts:1-2`)

### 테스트 경계

- 테스트가 있는 영역: `server/generator.ts`, `server/fallback.ts`, `src/components/PromptInput.tsx`.
- 테스트가 없는 영역: `server/index.ts`(라우팅, 프로바이더 호출, 에러 매핑), `src/hooks/useComponentGenerator.ts`, `ComponentCard`, `LivePreview`, `CodeView`. 이 영역을 수정할 때는 직접 동작을 확인하거나 테스트를 함께 추가한다.

## Project Context

프롬프트를 받아 AI로 React 컴포넌트를 생성하고 미리보기와 코드를 보여주는 도구.
Stack: React 19, TypeScript, Vite, Bun(API 서버), react-live, vitest.

## Standards and References

- 커밋: 한국어, `feat|fix|refactor|chore: 요약` 형식. 절차는 `.claude/skills/commit/SKILL.md`를 따른다.
- `.env`, `*.local` 파일은 커밋하지 않는다. (`.gitignore` 참고)
- **Maintenance Policy:** 이 문서의 규칙과 코드가 어긋나는 것을 발견하면 작업을 마친 뒤 이 문서 갱신을 제안한다.

## Context Map

- **[서버 수정 (Bun API, 프로바이더 호출)](./server/AGENTS.md)** — `server/` 아래 파일을 고칠 때.
- **[UI 수정 (React, 스타일, 미리보기)](./src/AGENTS.md)** — `src/` 아래 파일이나 CSS를 고칠 때.
