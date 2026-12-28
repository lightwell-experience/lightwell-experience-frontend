---
name: review-pull-request
description: Review a GitHub pull request from a URL. Checks the branch out in a temporary directory, traces how the changed code is used, reads linked Jira issues and related pull requests, checks that each commit is one logical change, and drafts a short summary, a commit-quality paragraph, and informal line comments with severity (high, medium, low). Use when the user asks to review a pull request or provides a GitHub pull request link.
disable-model-invocation: true
---

# Review a pull request

The user provides a GitHub pull request link. Review that pull request from a fresh checkout, not from a local working tree.

If the user did not include a link, ask for it and stop.

## Check out

Run:

From the repository root:

```bash
docs/skills/review-pull-request/scripts/checkout-pr.py "<pull-request-url>"
```

The script clones into a temp directory and prints `work_dir`, `repo_dir`, `context_file`, and `diff_file`. Read `review-context.md` first, then the diff, then the changed files in `repo_dir`. The context lists commits oldest first, with the full message and diff stat. Leave the temp directory in place until the review is done.

If the script fails, report the error and stop.

For each linked pull request, run the same script with `--meta-only`. Check the branch out fully only when it edits the same area, or a Jira link says the two changes belong together. Read that overlap. Comments still go on the pull request under review.

## Jira

Skip this when the context lists no issue keys.

For each key:

1. If a browse URL is present, read that page.
2. Otherwise look the key up with the Atlassian tools. Call `getAccessibleAtlassianResources` once, then `getJiraIssue` with that `cloudId`, the issue key, and `view` set to `evidence`.
3. If that site does not have the issue, read `https://issues.redhat.com/browse/<KEY>`.

Read the summary, description, status, parent, and issues that block this one or that this one blocks. Follow those one level. Pull request URLs on the issue count as linked pull requests.

Use that to learn why the change exists and how the tickets connect. If an issue cannot be loaded, say so in the summary and continue the code review.

## Read the change in context

Search the checked-out repo for callers and tests of each changed function, type, endpoint, component, query, or flag. Judge the diff against those callers, against the patterns already in the repo, and against the Jira requirement.

Look for broken behavior, missed callers, contract changes, missing tests on risky logic, and security problems. Skip a point an existing review comment already covers.

## Commits

Read the commits in `review-context.md` from oldest to newest. When a later commit touches the same files as an earlier one, compare the two patches with `git -C <repo_dir> show <hash>`.

Check that:

- Each commit is one logical change, and the sequence makes sense.
- A later commit does not mainly repair, revert, or finish an earlier commit in this pull request.
- The message describes the change.

Stick to the bigger problems: unrelated work bundled in one commit, a later commit that fixes an earlier one, or a substantial commit whose message does not say what changed. Leave subject length, punctuation, mood, and trailers alone. Several files in one commit is fine when they belong to the same change. One commit for the whole pull request is fine when that commit is one change.

## Reply

The reply has a summary, a commit-quality paragraph, and comments. Add "What could have been done better" only when the history has a real problem.

### Summary

A short paragraph on what the pull request is doing. Include the Jira background or a linked pull request only when it changes the meaning of the change.

### Commit quality

One short paragraph on the commit history. When the history is fine, say that each commit is one change and the messages describe them, then stop. When it is not, say what is wrong. Keep this to the bigger problems.

### What could have been done better

Only when a commit bundles unrelated changes, a later commit fixes an earlier one, or a substantial message does not describe the change. A few short bullets: the commit, what is wrong, and what to do instead.

### Comments

For every suggestion, give the severity, the file and line where the comment should be posted, and the comment. Use a line on the pull request branch inside the changed hunk. The comment text is what gets pasted; keep the severity outside it.

Keep each comment short, to the point, and informal. If something is unclear, prefer asking a question in the comment.

Severity:

- **high** — Definite issue, and needs to be fixed.
- **medium** — Likely issue, needs to be talked about.
- **low** — Nitpick, good practice, suggestion.

No comments is a fine review. Do not post anything to GitHub or Jira unless the user asks.

## Example

```markdown
## Summary

Adds unremediated beacon rows to the coverage seed and skips resolutions the importer cannot reproduce. LWLP-2516 is about serving package lists from Pulp, so this seed data looks like it belongs to a different change.

## Commit quality

`abc1234` puts the seed data and the importer skip in one commit, and `def5678` only puts `unremediated` back after that commit dropped it.

## What could have been done better

- Split `abc1234` into the seed data and the importer skip.
- Fold `def5678` into the commit that dropped `unremediated`.

## Comments

1. **high** · `pkg/beacon/seed.go:88`
   This inserts `unremediated` rows, but `ListReports` still drops that status. They'll never show up. Was the filter supposed to change too?

2. **medium** · `pkg/beacon/seed.go:140`
   Won't Fix is ignored here and stored two functions down. Which one should win?

3. **low** · `pkg/beacon/seed.go:22`
   The other seed files log the skip reason. Want the same here?
```
