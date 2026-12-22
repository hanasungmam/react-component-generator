// PreToolUse(Bash) 훅: git commit 실행 전에 전체 테스트를 돌리고, 실패하면 exit 2로 차단한다.
const input = JSON.parse(await Bun.stdin.text());
const command: string = input?.tool_input?.command ?? '';

if (!/\bgit\b[^|;&\n]*\bcommit\b/.test(command)) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const result = Bun.spawnSync(['bun', 'run', 'test'], {
  cwd,
  stdout: 'pipe',
  stderr: 'pipe',
});

if (result.exitCode === 0) process.exit(0);

const tail = (result.stdout.toString() + result.stderr.toString()).slice(-3000);
console.error(
  `커밋 차단: 테스트가 실패했습니다 (exit ${result.exitCode}). 실패를 고친 뒤 다시 커밋하세요.\n\n${tail}`,
);
process.exit(2);
