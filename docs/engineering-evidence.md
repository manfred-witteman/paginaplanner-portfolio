# AI-assisted engineering practice

I use coding agents as collaborators in a human-directed, iterative process. I specify product behavior, give agents scoped context and constraints, review design choices and validate changes through regressions and observable outcomes.

## Evidence from the original project

The project history and dated handover record both Claude and Codex contributing to the same codebase, including work split across non-overlapping tasks and cross-agent review. The handover describes:

- **AI privacy boundary (11–12 October 2026):** move from feature switches toward policy enforced at the processing boundary, with content classification, permitted execution locations and denial outside the authorized task.
- **Security and persistence review (12 October):** review separate agents' changes around backup/restoration and credential/log handling, followed by regressions on a copy.
- **Planning equivalence (23–24 October):** compare migrated server behavior to the still-live browser code using reproducible generated scenarios, rather than relying on a refactor's apparent success.
- **User interaction regression (24 October):** investigate a race between dragging an image and asynchronous redraw, then test the previously failing interaction.
- **Native acceptance review (3 October):** document both successful render checks and failed initial test setup attempts. Do not count invalid or incomplete probes as acceptance.

The original full handover, private source history and native rendering checks can be shown selectively in a controlled demonstration, subject to disclosure permission. This repository does not publish that private history.

## Review process today

`AGENTS.md` and the repo-local skills consolidate the agent operating model as of 24 December 2026. They were created after the historical examples above and are not represented as historical files. The portable tests in this repository were created for this public extract, exercise authentic selected source, and do not claim historical authorship or full product acceptance.

## Run record template

- Human request and acceptance criteria:
- Agent context, instructions and task split:
- Proposed approaches and human decisions:
- Implementation, review findings and changes:
- Test commands and observed results:
- Known limits and next action:

A record should distinguish actual observations from claims and plans. Don't invent prompts, stakeholder statements, percentages of AI-written code or completed tests.
