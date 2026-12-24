# Product requirements and user experience

These requirements are a retrospective summary of product decisions documented during the original project in September and October 2026, not a reconstruction of external interviews.

A publishing workspace must fit how journalists, desk editors, external authors and designers work under deadline. My aim is to make the user's job easier, not demonstrate AI for its own sake.

| User need | Engineering decision | Evidence |
|---|---|---|
| Work without waiting after every edit. | Keep direct manipulation responsive; delay unnecessary redraw during a drag, show progress for expensive rendering and prioritize editorial work without indefinitely blocking authors. | Original project: render queue and browser interaction regression tests. `web/js/toestand.js` shows explicit deferred-draw and render state. |
| Understand what can be done and why something is unavailable. | Show role-specific actions and understandable reasons for denial; authoritative checks remain on the server. | `web/js/rechten.js`, portfolio browser tests. |
| Preserve editorial agency. | AI proposes changes rather than silently changing source material. Do not invent missing quotations or content to fill space. | Original workflow and approval UI; `lube/ai.py` disables the fill operation and restricts processing. |
| Preserve confidential unpublished and licensed content. | Classify content and authorize model location per task; reject disallowed calls and silent fallback. | `lube/ai.py`, tested policy decisions. |
| Let contributors use useful text formatting without introducing active markup. | Allow supported formatting without attributes, reject unsafe elements and remove unrecognized fields. | `lube/tekstinhoud.py`, text-input tests. |
| Respect professional roles and ownership of work. | Keep editorial content and visual design distinct; make conflicts and handoffs explicit. | Browser permission logic and documented full-application architecture. |

## UX in action

Specific historical decisions include: a fix for a photo-drag race introduced by an asynchronous redraw; validation before enabling a writing-link action; removal of redundant photo panel metadata; and privacy-aware previews scoped to a contributor's own article. These examples come from the original development handover, with regression cases recorded there.

**Stakeholder validation:** the original records include industry-facing demonstration and pilot planning, plus repeated feedback from the project owner. They do not alone establish that an external newspaper's editors co-authored requirements or formally accepted the product. External feedback may be added when confirmed and authorized for disclosure.
