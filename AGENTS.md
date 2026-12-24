# Paginaplanner portfolio — agent guidance

This is a deliberately bounded public extract of a larger private publishing prototype. Do not imply it is a complete deployment, and keep source provenance intact.

1. Inspect `git status`, the diff and `docs/provenance.md`. Classify source files as original snapshots, adaptations or new portfolio material.
2. Translate the request into acceptance criteria. Consult `docs/requirements.md` for UX and data-boundary decisions.
3. Use synthetic data for all examples and automated tests. Never copy a private checkout, database, handover, account, credential, unpublished article, licensed photo, or operational log into this repository.
4. Keep model execution behind the policy boundary; human editorial choices remain explicit. Browser permission logic is UX only; authoritative enforcement belongs on the full backend. Treat user input and model output as untrusted.
5. For examples requiring the private application, follow `docs/local-demo.md`; do not launch or write to existing user data without permission.
6. Apply relevant skills in `.agents/skills/` and run the offline suite before proposing a change. Record what you actually tested and distinguish portable unit tests from full integration tests.
7. Review the diff for unexpected scope, sensitive data, incorrect claims, licensing uncertainty and output from other agents. Use a focused branch and a reviewable PR.

Original source snapshots should not be silently edited or described as historical work if changed. Document adaptations separately.
