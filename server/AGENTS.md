# server/AGENTS.md

## Module Context

Bun으로 실행되는 API 프록시. 브라우저 대신 Anthropic, Google API를 호출하고, 응답을 react-live가 실행할 수 있는 코드로 정규화한다. 프런트엔드와는 `/api/config`, `/api/generate` 두 엔드포인트로만 연결된다.

## Tech Stack and Constraints

- 런타임은 Bun이다 (`Bun.serve`, `process.env`). Node 전용 서버 프레임워크(express 등)를 추가하지 않는다.
- HTTP 호출은 전역 `fetch`를 쓴다. SDK나 axios를 추가하지 않는다. (근거: `index.ts:69`, `index.ts:101`)
- 파일 이름은 소문자 단어(`generator.ts`, `fallback.ts`), 테스트는 같은 폴더의 `*.test.ts`.

## Implementation Patterns

- 새 후처리 로직은 `generator.ts`처럼 부수효과 없는 순수 함수로 만들고 `index.ts`에서 조합한다.
- 여러 모델을 순서대로 시도해야 하면 `withModelFallback(models, attempt)`를 재사용한다. (근거: `fallback.ts:3`, `index.ts:135`)
- 응답은 항상 `CORS_HEADERS`를 포함한다. 새 `Response.json`에도 빠뜨리지 않는다. (근거: `index.ts:51-55`, `index.ts:155`)

## Testing Strategy

```bash
bun run test server/generator.test.ts
bun run test server/fallback.test.ts
```

- `index.ts`는 import 시 서버가 뜨므로 테스트 대상이 아니다. 테스트하려면 로직을 별도 모듈로 분리한다.
- 순수 함수에는 정상 입력, 빈 입력, 코드펜스가 섞인 입력을 함께 검증한다.

## Local Golden Rules

- Do: 클라이언트가 보낸 `apiKey`가 `.env` 키보다 우선한다. 이 순서를 바꾸지 않는다. (근거: `index.ts:64-66`)
- Do: 에러 응답에 사용자가 조치할 수 있는 한국어 안내를 쓴다(과부하, 요청 과다). 새 상태 코드를 매핑하려면 `catch` 블록의 분기를 확장한다. (근거: `index.ts:191-212`)
- Don't: 환경변수 키 값, 프로바이더 요청 URL을 응답이나 로그에 포함하지 않는다. (근거: `index.ts:99`)
- Don't: 시스템 프롬프트에서 `render(<Name />)` 호출, import 금지, TypeScript 문법 금지 규칙을 지우지 않는다. 미리보기가 깨진다. (근거: `index.ts:11-12`, `index.ts:20`)
- Don't: `stripCodeFences`나 `ensureRenderCall`의 정규식을 바꿀 때 기존 테스트를 지우지 않는다. 모델이 펜스를 붙이거나 `render` 호출을 빠뜨리는 실제 응답을 막는 장치다. (근거: `generator.ts:5-24`)
