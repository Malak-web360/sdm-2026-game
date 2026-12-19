---
name: start-issue
description: Prepare an isolated branch for a numbered game issue.
---
Read CLAUDE.md. Replace N with the issue number.

1. Run `gh issue view N --json title,labels,body,projectItems,state`. Check for an open, labeled issue, a Goal, a Done when checklist and Ready to development status. Run the CLAUDE.md intake command and review each pass condition. Resolve missing criteria with the owner.
2. Check `gh pr list --search "in:body N"` for existing work. Inspect actual closing references. Resume an existing branch instead of duplicating it.
3. Check `git status --short`. Preserve unrelated work. Fetch origin and run `git switch -c feat/N-short-name origin/main --no-track` with the appropriate type and slug.
4. Move to In progress or report the transition if access fails. Map each criterion to a test. Run npm ci and npm run check to record baseline failures before editing.
5. Plan a QA handoff. Never accept, approve, merge, enable auto-merge or run the owner acceptance workflow.
