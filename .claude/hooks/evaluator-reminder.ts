// Stop 훅: 이번 턴에서 코드를 생성·수정했는데 그 이후 evaluator 서브 에이전트를 호출하지 않았다면,
// 멈추지 못하게 막고 evaluator 호출을 리마인드한다.
// 한계: Bash(sed, 리디렉션 등)로 바꾼 파일은 감지하지 못한다.
type Block = {
  type?: string;
  id?: string;
  tool_use_id?: string;
  is_error?: boolean;
  text?: string;
  name?: string;
  input?: Record<string, unknown>;
};
type Entry = {
  type?: string;
  isSidechain?: boolean;
  isMeta?: boolean;
  message?: { content?: string | Block[] };
};

const CODE_FILE = /\.(ts|tsx|js|jsx|mjs|cjs|css)$/;
const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
// 턴 도중 시스템이 주입하는 user 항목은 사용자 프롬프트가 아니다.
const INJECTED = /^\s*<(system-reminder|task-notification|local-command|command-name)/;

const textOf = (e: Entry): string | undefined => {
  const c = e.message?.content;
  if (typeof c === 'string') return c;
  if (!Array.isArray(c)) return undefined;
  const texts = c.filter((b) => b.type === 'text').map((b) => b.text ?? '');
  return texts.length ? texts.join('\n') : undefined;
};

const isUserPrompt = (e: Entry) => {
  if (e.type !== 'user' || e.isMeta) return false;
  const text = textOf(e);
  return text !== undefined && !INJECTED.test(text);
};

try {
  const input = JSON.parse(await Bun.stdin.text());

  // 리마인드로 이어진 재시도에서는 다시 막지 않는다 (무한 루프 방지).
  if (input?.stop_hook_active || !input?.transcript_path) process.exit(0);

  const entries: Entry[] = (await Bun.file(input.transcript_path).text())
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as Entry];
      } catch {
        return [];
      }
    })
    .filter((e) => !e.isSidechain);

  let start = 0;
  entries.forEach((e, i) => {
    if (isUserPrompt(e)) start = i;
  });
  const turn = entries.slice(start + 1);

  // 실패한 도구 호출은 수정으로 세지 않는다.
  const failed = new Set<string>();
  for (const e of turn) {
    if (e.type !== 'user' || !Array.isArray(e.message?.content)) continue;
    for (const b of e.message.content) {
      if (b.type === 'tool_result' && b.is_error && b.tool_use_id) failed.add(b.tool_use_id);
    }
  }

  // 마지막 코드 수정보다 뒤에 evaluator 호출이 있어야 평가한 것으로 본다.
  let lastEdit = -1;
  let lastEval = -1;
  let seq = 0;
  for (const e of turn) {
    if (e.type !== 'assistant' || !Array.isArray(e.message?.content)) continue;
    for (const b of e.message.content) {
      if (b.type !== 'tool_use') continue;
      seq++;
      const filePath = String(b.input?.file_path ?? b.input?.notebook_path ?? '');
      if (WRITE_TOOLS.has(b.name ?? '') && CODE_FILE.test(filePath) && !failed.has(b.id ?? '')) {
        lastEdit = seq;
      }
      if ((b.name === 'Agent' || b.name === 'Task') && b.input?.subagent_type === 'evaluator') {
        lastEval = seq;
      }
    }
  }

  if (lastEdit === -1 || lastEval > lastEdit) process.exit(0);

  console.log(
    JSON.stringify({
      decision: 'block',
      reason: [
        '[Evaluator 리마인더] 마지막 코드 생성/수정 이후 evaluator 서브 에이전트를 호출하지 않았습니다.',
        '완료 보고 전에 Agent 도구로 subagent_type "evaluator"를 호출해 변경 파일과 의도를 넘기고, 적대적 평가를 받으세요.',
        '지적된 결함 중 타당한 것은 고치고, 타당하지 않다고 판단한 것은 이유와 함께 사용자에게 보고하세요.',
      ].join('\n'),
    }),
  );
} catch {
  // 입력이 깨졌거나 transcript를 읽지 못해도 Stop을 막지 않는다.
  process.exit(0);
}
