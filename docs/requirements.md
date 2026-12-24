# Product decisions

The functionality was developed in close consultation with newspaper designers and editors. This is a summary, written afterwards, of decisions from September and October 2026. The application is a prototype; no newspaper has formally adopted it.

| What the user needs | Decision | Where to see it |
|---|---|---|
| Keep working while pages are composed | Pages are composed in the background; the last page image stays visible; a newer request replaces an older one | `stopCheck` and the render queue, in the full application |
| Not lose work to a colleague | Save only what you changed; merge per paragraph; show a message when merging is impossible | `web/js/sync.js` |
| Not have a page change under the pointer | Redraws wait until the pointer is released | Case study |
| Text that fits, without visible tricks | Small tracking changes within limits; keep a change only if the fit improves and typesetting does not get worse | `indesign/copyfit-excerpt.jsx` |
| Stay in charge of the text | AI proposes and the editor decides; missing quotes or facts are never invented | Full application |
| Keep unpublished copy confidential | Classify content and allow model locations per class | `lube/ai.py` |
| Know why something is not possible | Give the reason, such as a missing permission or another owner | `web/js/rechten.js` |
