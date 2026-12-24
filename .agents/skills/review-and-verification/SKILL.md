---
name: review-and-verification
description: Verify agent-authored code and prepare evidence-based review, test and handover notes.
---

1. Compare changes to acceptance criteria and inspect every affected interface.
2. Review for regression, invalid assumptions, privacy, authorization, error handling, unnecessary code and invalid claims.
3. Execute the offline test commands in README.md. Report failures and skips truthfully. The full native application and integration tests cannot be inferred from this extract.
4. Record the human request, agent context, decisions, files, reproducible tests, observed results and open risks. Never invent retrospective prompts or stakeholder feedback.
5. Prepare a focused PR; obtain separate authorization for changes to private source or local data.
