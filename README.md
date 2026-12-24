# Paginaplanner: engineering portfolio

**Manfred Witteman** · Product engineering · AI-assisted development

Paginaplanner is a working prototype for planning and composing newspaper pages. Editors work in the browser, Adobe InDesign composes the real page, and text is fitted to the available space. The prototype is about 37,000 lines of Python, JavaScript and ExtendScript, built from 26 September 2026 in close consultation with newspaper designers and editors.

![The planner with a front page in the middle, unplaced articles on the left and the text editor on the right](docs/images/planner.jpg)

*The front page as composed by InDesign, with one article selected for editing. Front page photo: David van Dam / de Volkskrant.*

This repository is a **selection, not the application**. It holds original code with tests that run offline. The code and its comments are in Dutch; there is a [short glossary](#glossary).

```mermaid
flowchart LR
  subgraph Browser
    P[Planner<br/>pages, copy, photos]
  end
  subgraph Server[Python server]
    R[Permissions and<br/>input cleaning]
    L[(Event log<br/>SQLite)]
    Q[Render queue]
    A[AI policy gate]
  end
  P <-->|changed units and<br/>their sequence number| R
  R <--> L
  R --> Q
  Q -->|job| I[Adobe InDesign<br/>compose and fit]
  I -->|page image and<br/>measured report| P
  R --> A
  A -->|if policy allows| X[External model]
  A -->|if policy allows| M[Model on this Mac]
```

## What to look at

| Problem | Code | Tests |
|---|---|---|
| **Make text fit a newspaper column.** Find widows, orphans and single-word last lines, try a typographic change in InDesign, and undo it if the page did not improve. | [`indesign/copyfit-excerpt.jsx`](indesign/copyfit-excerpt.jsx) | [copyfit](tests/copyfit.test.mjs) |
| **Several people edit the same article.** Merge per paragraph, field and photo; refuse to guess when both sides restructured the text. | [`web/js/sync.js`](web/js/sync.js) | [merge](tests/sync-merge.test.mjs) |
| **Keep unpublished copy away from external AI.** Policy is enforced right before each model call, with no silent fallback. | [`lube/ai.py`](lube/ai.py) | [AI policy](tests/test_ai_policy.py) |
| **The page redraws while you drag something on it.** | [Case study](case-studies/redraw-during-drag/README.md) | [redraw gate](tests/redraw-gate.test.mjs) |
| **Accept formatted text from outside authors** without accepting active markup. | [`lube/tekstinhoud.py`](lube/tekstinhoud.py) | [text input](tests/test_text_input.py) |
| **Explain why an action is unavailable.** The server makes the binding decision. | [`web/js/rechten.js`](web/js/rechten.js) | [permissions](tests/browser-rights.test.mjs) |

If you have five minutes, read the case study and the copyfit excerpt.

## Run the tests

Python 3.11+ and Node.js 22+. No packages, network, credentials or InDesign needed.

```sh
python3 -m unittest discover -s tests -p 'test_*.py'
node --test tests/*.test.mjs
```

The tests check the logic of these files. They do not cover the full application, and InDesign is simulated.

## More

- [How I work with coding agents](docs/working-with-agents.md)
- [Product decisions](docs/requirements.md)
- [Where each file comes from, and what was changed](docs/provenance.md)

I can show the full application and its development records in a live demonstration.

## Glossary

| Dutch | English | Dutch | English |
|---|---|---|---|
| `alinea` | paragraph | `mag` | is allowed |
| `basis`, `mijn`, `hun` | base, mine, theirs | `plaats` | place where a model runs |
| `drieweg` | three-way (merge) | `rechten` | permissions |
| `geweigerd`, `weigering` | refused, refusal | `soort` | kind |
| `hoerenjong` | widow (last line at the top of a column) | `stuk` | article |
| `kop` | headline | `taak` | task |
| `kopij` | copy, unpublished text | `toestemming` | authorization |
| `krapper`, `ruimer` | tighter, looser | `weeskind` | orphan (first line at the bottom of a column) |

The code is shared for portfolio review. No open-source license is granted.
