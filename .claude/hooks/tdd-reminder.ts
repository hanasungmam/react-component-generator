// PreToolUse(Write|Edit|NotebookEdit) 훅: .ts/.tsx 파일을 생성·수정하기 전에
// .claude/rules/tdd.md의 TDD 규칙 준수 여부를 에이전트에게 다시 확인시킨다.
// 차단하지 않고 additionalContext로 리마인더 프롬프트만 주입한다.
const input = JSON.parse(await Bun.stdin.text());
const filePath: string = input?.tool_input?.file_path ?? '';

if (!/\.(ts|tsx)$/.test(filePath)) process.exit(0);

const reminder = [
  `[TDD 리마인더] ${filePath} 를 작성/수정하려 합니다. 진행하기 전에 .claude/rules/tdd.md 규칙을 지키고 있는지 스스로 점검하세요.`,
  '',
  '1. 이 변경이 TDD 적용 대상인가? (비즈니스 로직, API, 유틸, 버그 수정은 대상. 타입 정의, 설정, 로직 없는 순수 UI는 제외. 애매하면 적용)',
  '2. 대상이라면 RED가 먼저다: 실패하는 테스트를 작성하고 실행해서 "기능 미구현" 때문에 실패하는 것을 확인했는가?',
  '3. 테스트 전에 프로덕션 코드를 이미 썼다면, 그 코드를 삭제하고 RED부터 다시 시작해야 한다. 참고용으로 남기지 않는다.',
  '4. GREEN은 테스트를 통과시키는 최소한의 코드만 쓴다 (YAGNI). 테스트를 고쳐서 통과시키지 않는다.',
  '5. REFACTOR는 모든 테스트가 green인 상태에서 새 동작 없이 정리만 한다.',
  '',
  '위 단계를 건너뛰었다면 지금 작업을 멈추고 규칙에 맞는 순서로 되돌아가세요.',
].join('\n');

console.log(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      additionalContext: reminder,
    },
  }),
);
