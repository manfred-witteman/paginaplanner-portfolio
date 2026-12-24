# Case study: the page redraws while you drag something on it

24 October 2026 · [`redraw-gate.mjs`](redraw-gate.mjs) · [tests](../../tests/redraw-gate.test.mjs)

## Problem

InDesign composes pages in the background, and colleagues' changes arrive at any moment. Each update calls `drawPage`, which replaces the page's HTML. If that happened during a drag, the element under the pointer was gone: the user was dragging something no longer on screen, or a click never arrived.

A crash while dragging a photo a second time was fixed first. That handover listed the wider problem as something for after the demo. I asked for it to be fixed properly straight away.

## Options

| Option | Why (not) |
|---|---|
| Skip the redraw at each caller while a button is down | Already done in two places. Both skipped the redraw and never caught up, and a new caller could forget the check. |
| Redraw only the parts that changed | Solves more, but means rewriting the page renderer. |
| **Let `drawPage` itself wait, then redraw once after release** | One place, covers every caller, nothing is lost. Chosen. |

## Details that matter

- **When waiting starts.** A click that selects a block must redraw immediately. Waiting therefore starts one task after the press. A microtask is too early: with a real click it runs before the page's own listener.
- **When waiting ends.** The browser does not always report a release outside the window. Losing window focus, a cancelled pointer, or a move without a pressed button also count as a release.
- **Exceptions.** Opening a photo crop belongs to the press itself, so that redraw goes ahead. Presses outside the page never hold redraws, because dragging to the neighbouring page redraws on purpose.

## Cost

The user sees a colleague's change to the page only after letting go.

## Verification

The original fix had two browser tests: one redraws halfway through a drag and fails without the fix, the other uses real mouse input. Those need the full application. The version here takes the page and event source as arguments, so the same rules can be tested without a browser.
