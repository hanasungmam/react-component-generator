# English PR Template

For English-language projects, including international open source. Keep the section titles and order, and fill in each `<...>`. Delete "(optional)" sections entirely when they do not apply.

## Title rules

- 70 characters or fewer, imperative mood ("Add", "Fix", not "Added", "Fixes"), no trailing period
- If the repository has no convention, use `feat|fix|refactor|chore: summary`
- Describe the outcome for users, not the mechanics of the change

## Body

```markdown
## Summary

<What this PR changes, in 1-3 sentences. A reviewer should understand the scope from this alone.>

## Motivation

<Why this is needed: the problem, the context, the limits of the current behavior. Link related issues below.>

Closes #<issue number>

## Changes

- <Change 1: describe behavior, not a file list>
- <Change 2>

## How to test

<How a reviewer can verify this. Include commands and the expected result.>

```bash
<test command you ran>
```

## Screenshots (optional)

<Only for UI changes. Include before and after.>

## Notes for reviewers (optional)

<What to focus on, known limitations, follow-up work, compatibility impact.>

## Checklist

- [ ] I added or updated tests
- [ ] Tests and lint pass locally
- [ ] I updated the relevant documentation
- [ ] This PR contains no secrets or personal information
```

## Writing guidelines

- **Summary** describes the whole PR in a sentence or two. Do not paste a commit message.
- **Motivation** matters most. The diff already shows what changed; explain why.
- **How to test** lists only what you actually ran. If you did not run something, say so.
- Check only the checklist items you actually verified.
- Follow any contribution rules in CONTRIBUTING.md, such as a required issue link or a sign-off line (`Signed-off-by`), when the repository has them.
