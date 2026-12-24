# Where each file comes from

Original files were compared with revision `1d240492c431` (24 October 2026) of the private Paginaplanner project. Comments that mention a handover, endpoints or other modules refer to that project.

| File | Status |
|---|---|
| `web/js/rechten.js` | Original, unchanged |
| `indesign/copyfit-excerpt.jsx` | Three verbatim passages from `indesign/render.jsx`, with a new header |
| `lube/ai.py`, `lube/tekstinhoud.py`, `web/js/sync.js` | Original with the fixes below |
| `case-studies/redraw-during-drag/redraw-gate.mjs` | Adaptation of code in `web/js/page.js` and `web/planner.js` |
| `web/js/toestand.js` | New stand-in with the four fields `rechten.js` reads |
| `docs/images/planner.jpg` | Screenshot of the application at that revision, 24 December 2026; see below |
| Tests, documentation, agent instructions, CI | New, December 2026 |

## Fixes made here

Found while reviewing this portfolio in December 2026. Each has a test that fails on the original code. They have not been applied to the private project.

1. **Lost text.** `<embed>` has no closing tag, but the cleaner waited for one and dropped everything after it.
2. **Authorization too wide.** `pagePlanning` uses no model, yet its task authorized the local model even when policy did not allow that for the content. It now authorizes none.
3. **Classification too lenient.** An article without an id was ignored when classifying a group, so the group could count as published. It now counts as unpublished.
4. **Paragraph lost and duplicated in a merge.** Paragraphs were merged by position whenever both sides had the same number. If one editor turned A, B, C into B, A, C and another into A, C, B, the result was B, C, B. A moved paragraph is now recognized, and the merge refuses when the other side changed paragraphs too.
5. **Formatting not seen as a change.** Making text bold did not count as an edit, so it was not saved and could disappear in a merge. It now counts. The application's server makes the same comparison (`_tekst_sleutel` in `store.py`) and needs the same change before this can be used there.

The first three were found by Claude. The last two were found by ChatGPT, reviewing the result after all 44 tests had passed.

**Known limit.** Paragraphs have no identity of their own. One that is moved and edited at the same time cannot be recognized as moved, so such a merge can still go wrong. A real solution is a permanent id per paragraph.

## Screenshot

Taken on a copy of the demonstration edition of the fictional Marendams Dagblad. The page image was composed by InDesign earlier. InDesign did not run during the capture, so estimated headline outlines and a status message were hidden. The edition contains third-party photos and text used for demonstration; the rights remain with their owners.

## Not included

Databases, editorial content and photos other than those visible in the screenshot, InDesign templates, credentials and the private history. The tests use invented data.
