// Runs the original InDesign code against a small simulation of the text frame properties it reads. This checks the
// decision logic; real line breaking and composition can only be verified in InDesign.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

const source = readFileSync(new URL("../indesign/copyfit-excerpt.jsx", import.meta.url), "utf8");
const COLUMN = 100;
const STYLE_IDS = { brood: 1, "brood-eerste": 2, intro: 3, tussenkop: 4 };

// `Array` is shared because the original tests `x instanceof Array`, which fails across vm contexts.
function load(overrides = {}) {
  const jsx = createContext({ Array, job: {}, doc: {}, G: { colW: COLUMN }, log() {}, zet() {}, toJSON: JSON.stringify,
    stijlId: (role) => STYLE_IDS[role] ?? -1 });
  runInContext(source, jsx);
  return Object.assign(jsx, overrides);
}

// InDesign collections accept negative indexes and answer bulk questions through everyItem().
function collection(items) {
  const c = [...items];
  if (c.length) c[-1] = c[c.length - 1];
  c.firstItem = () => c[0];
  c.lastItem = () => c[c.length - 1];
  c.everyItem = () => new Proxy({}, { get: (_, key) => (key === "getElements" ? () => [...items] : items.map((x) => x[key])) });
  return c;
}

// paragraphs: [{ role, lines: [{ words, width }] }]; columns: number of lines per column.
function textFrame(paragraphs, columns, { continued = false } = {}) {
  let index = 0;
  const all = [], frame = { id: 7, previousTextFrame: continued ? { isValid: true } : null };
  const paras = paragraphs.map(({ role, lines }) => {
    const p = { isValid: true, index, appliedParagraphStyle: { id: STYLE_IDS[role] }, insertionPoints: [{ index }] };
    const own = lines.map(({ words, width }) => {
      const line = { index, length: 10, words: Array(words).fill("w"), horizontalOffset: 0, endHorizontalOffset: width,
        paragraphs: [p], insertionPoints: [{ index }], parentTextFrames: [frame] };
      index += 10;
      all.push(line);
      return line;
    });
    p.length = own.length * 10;
    p.lines = collection(own);
    return p;
  });
  let at = 0;
  frame.lines = collection(all);
  frame.paragraphs = collection(paras);
  frame.textColumns = columns.map((n) => ({ lines: collection(all.slice(at, (at += n))) }));
  frame.parentStory = { id: 9, paragraphs: collection(paras) };
  return frame;
}
const full = { words: 6, width: COLUMN };
const found = (list) => Array.from(list, (x) => `${x.t}/${x.c}/${x.p.index}`);

test("Finds a widow, an orphan and a single-word last line", () => {
  const jsx = load();
  const widow = textFrame([{ role: "brood", lines: [full, full, full] }], [2, 1]);
  assert.deepEqual(found(jsx.problemsBatch(widow)), ["hoerenjong/1/0"]);
  const orphan = textFrame([{ role: "brood", lines: [full, full] }, { role: "brood", lines: [full, full, full] }], [3, 2]);
  assert.deepEqual(found(jsx.problemsBatch(orphan)), ["weeskind/0/20"]);
  const single = textFrame([{ role: "brood", lines: [full, { words: 1, width: 40 }] }], [2]);
  assert.deepEqual(found(jsx.problemsBatch(single)), ["los woord/-1/0"]);
});

test("The fast bulk count agrees with the original count on 2,000 generated layouts", () => {
  const jsx = load();
  let seed = 20261004, problems = 0;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 2000; i++) {
    const paragraphs = Array.from({ length: 1 + random(6) }, () => ({
      role: ["brood", "brood-eerste", "intro", "tussenkop"][random(4)],
      lines: Array.from({ length: 1 + random(5) }, () => ({ words: 1 + random(4), width: 5 + random(95) })),
    }));
    let left = paragraphs.reduce((n, p) => n + p.lines.length, 0);
    const columns = Array.from({ length: random(4) }, () => { const n = random(left + 1); left -= n; return n; });
    columns.push(left);
    const frame = textFrame(paragraphs, columns, { continued: random(2) === 1 });
    const slow = found(jsx.problemsOud(frame));
    assert.deepEqual(found(jsx.problemsBatch(frame)), slow, `layout ${i}: ${JSON.stringify({ paragraphs, columns })}`);
    problems += slow.length;
  }
  assert.ok(problems > 1000, "the generated layouts must actually contain problems");
});

// Paragraphs whose tracking changes the simulated number of overset lines.
function fitting(fills, over, effect) {
  const items = fills.map((fill) => ({ isValid: true, fill, tracking: 0, lines: [1, 2], characters: [],
    appliedParagraphStyle: { id: STYLE_IDS.brood, name: "brood", tracking: 0 } }));
  const paragraphs = collection(items);
  paragraphs.item = (n) => items[n];
  const story = { id: 1, paragraphs };
  const ctx = { frame: { isValid: true, parentStory: story }, story, ps: items, telemetry: [], s: { over, under: 0, probs: 0 } };
  const jsx = load({
    lastFill: (p) => p.fill,
    evalState: () => ({ under: 0, probs: 0, over, ...effect(items, over) }),
  });
  return { jsx, ctx, items, info: { ingrepen: [] } };
}

test("Text that is too long is tightened where the last line is shortest, and only as far as needed", () => {
  const { jsx, ctx, items, info } = fitting([0.5, 0.1, 0.9], 1, ([, p], over) => ({ over: p.tracking <= -10 ? 0 : over }));
  jsx.copyfitKrapper(ctx, info);
  assert.deepEqual(items.map((p) => p.tracking), [0, -10, 0]);
  assert.equal(ctx.s.over, 0);
  assert.equal(info.ingrepen.length, 1);
});

test("An attempt that wins a line but causes a typesetting problem is rolled back", () => {
  const { jsx, ctx, items, info } = fitting([0.1], 1, ([p], over) => (p.tracking ? { over: 0, probs: 1 } : { over }));
  jsx.copyfitKrapper(ctx, info);
  assert.equal(items[0].tracking, 0);
  assert.deepEqual(ctx.s, { over: 1, under: 0, probs: 0 });
  assert.deepEqual(info.ingrepen, []);
  assert.deepEqual(ctx.telemetry.map((t) => t.geaccepteerd), [false, false]);
});
