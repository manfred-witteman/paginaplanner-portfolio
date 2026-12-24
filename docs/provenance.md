# Where each file comes from

Original files were compared with revision `1d240492c431` (24 October 2026) of the private Paginaplanner project. Comments that mention a handover, endpoints or other modules refer to that project.

| File | Status |
|---|---|
| `web/js/sync.js`, `web/js/rechten.js` | Original, unchanged |
| `indesign/copyfit-excerpt.jsx` | Three verbatim passages from `indesign/render.jsx`, with a new header |
| `lube/ai.py`, `lube/tekstinhoud.py` | Original with the fixes below |
| `case-studies/redraw-during-drag/redraw-gate.mjs` | Adaptation of code in `web/js/page.js` and `web/planner.js` |
| `web/js/toestand.js` | New stand-in with the four fields `rechten.js` reads |
| `docs/images/planner.jpg` | Screenshot of the application at that revision, 24 December 2026; see below |
| Tests, documentation, agent instructions, CI | New, December 2026 |

## Fixes made here

Found while reviewing this portfolio on 24 December 2026. Each has a test that fails on the original code. They have not been applied to the private project.

1. **Lost text.** `<embed>` has no closing tag, but the cleaner waited for one and dropped everything after it.
2. **Authorization too wide.** `pagePlanning` uses no model, yet its task authorized the local model even when policy did not allow that for the content. It now authorizes none.
3. **Classification too lenient.** An article without an id was ignored when classifying a group, so the group could count as published. It now counts as unpublished.

## Screenshot

Taken on a copy of the demonstration edition of the fictional Marendams Dagblad. The page image was composed by InDesign earlier. InDesign did not run during the capture, so estimated headline outlines and a status message were hidden. The edition contains third-party photos and text used for demonstration; the rights remain with their owners.

## Not included

Databases, editorial content and photos other than those visible in the screenshot, InDesign templates, credentials and the private history. The tests use invented data.
