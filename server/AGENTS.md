# server/AGENTS.md

## Module Context

Bun으로 실행되는 API 프록시. 브라우저 대신 Anthropic, Google API를 호출하고, 응답을 react-live가 실행할 수 있는 코드로 정규화한다. 프런트엔드와는 `/api/config`, `/api/generate/stream` 엔드포인트로 연결된다. 화면은 스트리밍(`/api/generate/stream`)만 쓰고, 한 번에 응답하는 `/api/generate`는 호환용으로 남아 있다.

## Tech Stack and Constraints

- 런타임은 Bun이다 (`Bun.serve`, `process.env`). Node 전용 서버 프레임워크(express 등)를 추가하지 않는다.
- HTTP 호출은 전역 `fetch`를 쓴다. SDK나 axios를 추가하지 않는다. (근거: `index.ts:69`, `index.ts:101`)
- 파일 이름은 소문자 단어(`generator.ts`, `fallback.ts`), 테스트는 같은 폴더의 `*.test.ts`.

## Implementation Patterns

- 새 후처리 로직은 `generator.ts`처럼 부수효과 없는 순수 함수로 만들고 `index.ts`에서 조합한다.
- 여러 모델을 순서대로 시도해야 하면 `withModelFallback(models, attempt)`를 재사용한다. (근거: `fallback.ts:3`, `index.ts:135`)
- 응답은 항상 `CORS_HEADERS`를 포함한다. 새 `Response.json`에도 빠뜨리지 않는다. (근거: `index.ts:51-55`, `index.ts:155`)

- 스트리밍 응답은 NDJSON(`application/x-ndjson`)이다. 한 줄에 `delta`(조각), `done`(정리된 전체 코드), `error` 중 하나를 보낸다. 직렬화·조립은 `stream.ts`의 `streamEvents`가 하고 `index.ts`는 연결만 한다. (근거: `stream.ts`, `index.ts`의 `ndjsonResponse`)
- 업스트림 연결을 먼저 연 뒤 응답을 시작한다. 그래야 503, 429 같은 HTTP 오류를 JSON과 상태 코드로 돌려줄 수 있다. 글자가 흐르기 시작한 뒤의 오류는 `error` 이벤트로 보낸다.

## Testing Strategy

```bash
bun run test server/generator.test.ts
bun run test server/fallback.test.ts
bun run test server/stream.test.ts
```

- `index.ts`는 import 시 서버가 뜨므로 테스트 대상이 아니다. 테스트하려면 로직을 별도 모듈로 분리한다.
- 순수 함수에는 정상 입력, 빈 입력, 코드펜스가 섞인 입력을 함께 검증한다.

## Local Golden Rules

- Do: 클라이언트가 보낸 `apiKey`가 `.env` 키보다 우선한다. 이 순서를 바꾸지 않는다. (근거: `index.ts:64-66`)
- Do: 에러 응답에 사용자가 조치할 수 있는 한국어 안내를 쓴다(과부하, 요청 과다). 새 상태 코드를 매핑하려면 `catch` 블록의 분기를 확장한다. (근거: `index.ts:191-212`)
- Do: 모델 폴백(`withModelFallback`)은 스트림을 여는 단계에만 적용한다. 글자가 이미 흘러나간 뒤에는 다른 모델로 바꿀 수 없다. (근거: `index.ts`의 `openGoogleStream`)
- Do: 스트림 경로의 유휴 제한은 `server.timeout(req, …)`으로 그 요청에만 늘린다. 모델이 첫 글자를 내기까지 기본 제한(10초)을 넘길 수 있기 때문이다. `Bun.serve`의 전역 `idleTimeout`을 늘리지 않는다. (근거: `index.ts`의 `STREAM_IDLE_TIMEOUT_SECONDS`)
- Do: 요청 검증은 `stream.ts`의 `validateGenerateRequest`, 에러 변환은 `mapProviderError`를 쓴다. 화면에 그대로 보여도 되는 에러는 `UserFacingError`와 상태 코드만 담은 HTTP 오류(`Claude|Gemini API error: NNN`)뿐이고, 나머지(JSON 파싱 오류, 네트워크 오류)는 업스트림 데이터나 URL(키 포함)이 섞일 수 있어 일반 안내로 바꾼다. 새 사용자용 문구는 `UserFacingError`로 던진다. (근거: `stream.ts`)
- Don't: 환경변수 키 값, 프로바이더 요청 URL을 응답이나 로그에 포함하지 않는다. 스트리밍용 Google URL(`streamGenerateContent`)에도 키가 쿼리로 들어간다. (근거: `index.ts:99`)
- Don't: 시스템 프롬프트에서 `render(<Name />)` 호출, import 금지, TypeScript 문법 금지 규칙을 지우지 않는다. 미리보기가 깨진다. (근거: `index.ts:11-12`, `index.ts:20`)
- Don't: `stripCodeFences`나 `ensureRenderCall`의 정규식을 바꿀 때 기존 테스트를 지우지 않는다. 모델이 펜스를 붙이거나 `render` 호출을 빠뜨리는 실제 응답을 막는 장치다. (근거: `generator.ts:5-24`)
