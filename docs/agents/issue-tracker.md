# GitHub Issues

Publish specs and tickets in [BowangLan/graphy](https://github.com/BowangLan/graphy/issues). Check the target with `gh repo view --json nameWithOwner` before filing. Use `-R BowangLan/graphy` when working in a fork.

**PRs as a request surface: no.** Triage issues only.

## Conventions

- Create an issue with `gh issue create --title "..." --body-file -` and pass the body on stdin.
- Fetch a ticket with `gh issue view <number> --json number,title,body,labels,comments`. Find tickets with `gh issue list --state open --label <label>`.
- Apply [triage labels](triage-labels.md) with `gh issue edit <number> --add-label <new> --remove-label <old>`.
- Link each ticket to its spec with `gh issue create --parent <spec>`. If sub-issues are unavailable, put `Part of #<spec>` at the top of the ticket.
- Record blockers with `gh issue edit <child> --add-blocked-by <blocker>`. If dependencies are unavailable, list them in the body as `Blocked by: #12, #14`. A ticket is unblocked when all blockers are closed.
- Post explanations with `gh issue comment <number> --body-file -` before closing with `gh issue close <number>`.

## Wayfinding

Use a `wayfinder:map` issue for notes, decisions, and open questions. Create sub-issues with the appropriate `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling`, or `wayfinder:task` label. Create missing labels on first use.

In map order, choose the first open, unassigned ticket with no open blockers. Claim it with `gh issue edit <number> --add-assignee @me`. When resolved, comment with the answer, close the ticket, and link to the answer under `## Decisions so far` in the map.
