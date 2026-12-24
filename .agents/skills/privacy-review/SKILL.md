---
name: privacy-review
description: Review AI policy, confidential content, model access, rich text, role-based access and public sharing boundaries.
---

1. Map actor, data classification, purpose, permitted processing, persistence and sinks. Use only synthetic fixtures.
2. Trace the authoritative model permission checks. Review disabled features, unavailable executors, fallback and out-of-task calls; do not allow silent fallback.
3. Treat AI and browser input as untrusted. Check markup, unexpected fields and permission denial cases. Browser permission checks do not replace backend authorization.
4. Check metadata, logs, errors and file paths for unintended disclosures. A hash is not a general anonymization guarantee.
5. Prove negative scenarios with deterministic tests. Do not claim security certification or clinical/regulatory compliance based on unit tests.
6. Before sharing anything externally verify ownership, secrets, personal data, assets and history. No private data belongs in this public repository.
