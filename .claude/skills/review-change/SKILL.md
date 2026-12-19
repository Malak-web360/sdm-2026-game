---
name: review-change
description: Validate a pull request before handing it to the human reviewer.
---
Read CLAUDE.md. Use the actual PR and issue numbers below.

1. Compare `gh pr diff PR` with `gh issue view N`. Verify scope, branch number, Closes reference, tests and absence of credentials.
2. On the trusted branch run npm ci, npm run check and npm audit --audit-level=high. For server changes start npm run dev and verify the affected route. Stop the server afterwards.
3. Run `gh pr checks PR`. Report failures with job links. Resolve or document security findings without weakening checks.
4. Match each numbered Verification result to its checklist task in order. Report missing evidence before QA. Summarize evidence per criterion and risks. Hand off at QA. Only a human can accept. Never mark Accepted or Done, approve, merge, enable auto-merge or run the owner acceptance workflow.
