# How I work with coding agents

Coding agents wrote code throughout this project. Of the 357 commits on the original project's main branch up to 24 October 2026, 314 name Claude as co-author; Codex also worked on the project. I decide what is built, judge the result in use, and set the rules the agents work by.

## Decisions and agreements

- **Newsroom before designer.** Agreed on 27 September: when an editor and a designer change the same paragraph, the editor's version wins. This is the `mijVoorrang` argument in [`sync.js`](../web/js/sync.js).
- **Outside authors can wait.** Measuring their text delayed page rendering for editors. I gave editors priority, because an outside author has more patience than an editor on deadline.
- **No headlines across the fold.** I do not see them in newspapers, so we did not build them. Photos across the fold we did build.
- **Remove what does not help.** I had the feature for using a phone as a camera taken out (23 October).
- **Fix causes.** I asked for the [redraw problem](../case-studies/redraw-during-drag/README.md) to be solved for every drag action, not only the one that crashed.

## How work is checked

- **Tests that fail without the fix.** A regression test should fail on the old code.
- **Old against new.** The faster count of typesetting problems could run beside the original and log every difference. The [copyfit test](../tests/copyfit.test.mjs) repeats that comparison.
- **Stress test.** On 11 October a simulated deadline with 20 users showed that confirmed work could be silently overwritten when a colleague saved between my save and the server's answer. The [merge tests](../tests/sync-merge.test.mjs) show the cause and the remedy.
- **One agent reviews another.** Claude prepared this portfolio and all 44 tests passed. I then had ChatGPT review it, and it found a merge that lost one paragraph and duplicated another. The tests only covered cases their author had thought of. The fix therefore includes a test with 5,000 generated edits. See [the list of fixes](provenance.md#fixes-made-here).
- **Copies, not live data.** Browser and stress tests run on a copy of the edition, with a simulated InDesign.

The instructions in [`AGENTS.md`](../AGENTS.md) and [`.agents/skills`](../.agents/skills) were written for this repository in December 2026. They are not the original project's instructions.
