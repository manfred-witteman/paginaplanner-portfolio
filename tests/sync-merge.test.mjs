// Portfolio tests of web/js/sync.js with synthetic editions.
import test from "node:test";
import assert from "node:assert/strict";
import { drieweg, neem, syncUnits, waarde } from "../web/js/sync.js";

const text = (kop, ...paras) => ({ kop, chapeau: "", auteur: "", paras: paras.map((t) => ({ soort: "brood", t })) });
const edition = (t) => ({ paginas: [], teksten: { a1: t }, kortingen: {} });
const merge = (base, mine, theirs, minePrevails) => drieweg("tekst:a1", edition(base), edition(mine), edition(theirs), minePrevails);
const read = (r) => [r.kop, ...r.paras.map((p) => p.t)];

test("Edits to different paragraphs and fields are both kept", () => {
  const r = merge(text("Head", "one", "two"), text("Head mine", "one mine", "two"), text("Head", "one", "two theirs"));
  assert.deepEqual(read(r), ["Head mine", "one mine", "two theirs"]);
});

test("Same paragraph: the edit that was saved first wins, other edits survive", () => {
  const r = merge(text("Head", "one"), text("Head mine", "one mine"), text("Head", "one theirs"));
  assert.deepEqual(read(r), ["Head mine", "one theirs"]);
});

test("Same paragraph against the designer: the newsroom wins", () => {
  const r = merge(text("Head", "one", "two"), text("Head", "one mine", "two"), text("Head", "one theirs", "two theirs"), true);
  assert.deepEqual(read(r), ["Head", "one mine", "two theirs"]);
});

test("One side adds a paragraph while the other edits the headline", () => {
  const r = merge(text("Head", "one"), text("Head mine", "one"), text("Head", "one", "new"));
  assert.deepEqual(read(r), ["Head mine", "one", "new"]);
});

test("Paragraphs restructured on both sides: refuses to guess", () => {
  assert.equal(merge(text("Head", "one"), text("Head", "one", "mine"), text("Head", "new", "one")), null);
});

test("Captions merge per photo; a caption I removed stays removed", () => {
  const e = (captions) => ({ fotoBijschrift: { a1: captions } });
  const both = drieweg("artmeta:a1", e({ "1.jpg": "Old" }), e({ "1.jpg": "Mine" }), e({ "1.jpg": "Old", "2.jpg": "Theirs" }));
  assert.deepEqual(both.fotoBijschrift, { "1.jpg": "Mine", "2.jpg": "Theirs" });
  const removed = drieweg("artmeta:a1", e({ "1.jpg": "Old" }), e({}), e({ "1.jpg": "Old" }));
  assert.equal(removed.fotoBijschrift, null);
});

test("The lost update: the merge base must be what I sent, not what the server returned", () => {
  const sent = text("Head", "one mine", "two");
  const returned = text("Head", "one mine", "two theirs"); // a colleague saved in between
  const now = text("Head", "one mine, more", "two"); // I kept typing
  // Server response as base: their sentence looks like something I deleted, so it disappears.
  assert.deepEqual(read(merge(returned, now, returned)), ["Head", "one mine, more", "two"]);
  // What I sent as base: both survive.
  assert.deepEqual(read(merge(sent, now, returned)), ["Head", "one mine, more", "two theirs"]);
});

test("Only changed units are detected, and taking the server copy does not share references", () => {
  const server = { ...edition(text("Theirs", "one")), belang: { a1: 3 } }, local = { ...edition(text("Mine", "one")), belang: { a1: 3 } };
  const changed = () => syncUnits(local, server).filter((u) => waarde(local, u) !== waarde(server, u));
  assert.deepEqual(changed(), ["tekst:a1"]);
  neem(local, server, "tekst:a1");
  assert.deepEqual(changed(), []);
  local.teksten.a1.kop = "Changed later";
  assert.equal(server.teksten.a1.kop, "Theirs");
});

// Both found by a second reviewer after all earlier tests passed.
const paragraphs = (...paras) => text("Head", ...paras);
const formatted = (t, ...rich) => ({ ...t, rich: { kop: t.kop, chapeau: "", auteur: "", paras: rich } });

test("Moved paragraphs are never merged by position, with either side taking precedence", () => {
  for (const [mine, theirs] of [
    [["B", "A", "C"], ["A", "C", "B"]], // two different swaps: used to give B, C, B
    [["B", "C", "D"], ["A", "B", "C2"]], // remove and add keeps the count equal: used to give B, C, C2
    [["B", "A", "C"], ["A", "B", "C2"]], // one side moves, the other edits
  ]) for (const minePrevails of [false, true]) {
    assert.equal(merge(paragraphs("A", "B", "C"), paragraphs(...mine), paragraphs(...theirs), minePrevails), null);
    assert.equal(merge(paragraphs("A", "B", "C"), paragraphs(...theirs), paragraphs(...mine), minePrevails), null);
  }
});

test("A move is kept when the other side left the paragraphs alone or made the same move", () => {
  const base = paragraphs("A", "B"), moved = paragraphs("B", "A");
  assert.deepEqual(read(merge(base, moved, text("Head theirs", "A", "B"))), ["Head theirs", "B", "A"]);
  assert.deepEqual(read(merge(base, moved, moved)), ["Head", "B", "A"]);
});

test("Repeated or empty paragraphs are not mistaken for a move", () => {
  assert.deepEqual(read(merge(paragraphs("", "x", "y"), paragraphs("", "", "y"), paragraphs("", "x", "z"))), ["Head", "", "", "z"]);
});

test("Generated edits: a merge never duplicates a paragraph or drops one that both sides kept", () => {
  let seed = 20261224, merged = 0;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const base = ["A", "B", "C", "D"];
  const change = (side) => {
    const p = [...base];
    for (let n = random(3); n >= 0; n--) {
      const i = random(p.length), action = random(8);
      if (action === 0) p.splice(random(p.length), 0, ...p.splice(i, 1));
      else if (action >= 3) p[i] = `${side}${random(1000)}`;
      else if (action === 1) p.splice(i, 0, `${side}${random(1000)}`);
      else if (p.length > 1) p.splice(i, 1);
    }
    return p;
  };
  for (let i = 0; i < 5000; i++) {
    const mine = change("m"), theirs = change("t"), r = merge(paragraphs(...base), paragraphs(...mine), paragraphs(...theirs), i % 2 === 1);
    if (!r) continue;
    merged++;
    const result = r.paras.map((p) => p.t), info = JSON.stringify({ mine, theirs, result });
    for (const b of base) {
      assert.ok(result.filter((p) => p === b).length <= 1, info);
      if (mine.includes(b) && theirs.includes(b)) assert.ok(result.includes(b), info);
    }
  }
  assert.ok(merged > 500, "enough generated cases must actually merge");
});

test("A formatting-only change is detected; plain rich text is not a change", () => {
  const value = (t) => waarde(edition(t), "tekst:a1");
  const plain = paragraphs("one & two");
  assert.notEqual(value(plain), value(formatted(plain, "<b>one</b> &amp; two")));
  assert.equal(value(plain), value(formatted(plain, "one &amp; two")));
  // The browser and the server write a non-breaking space differently.
  assert.equal(value(formatted(plain, "<b>one</b>&nbsp;x")), value(formatted(plain, "<b>one</b>\u00a0x")));
});

test("Formatting by one side survives a text edit by the other, whoever takes precedence", () => {
  const base = formatted(paragraphs("one", "two"), "one", "two");
  const bold = formatted(paragraphs("one", "two"), "<b>one</b>", "two");
  const edited = formatted(paragraphs("one", "two edited"), "one", "two edited");
  for (const minePrevails of [false, true]) for (const [mine, theirs] of [[bold, edited], [edited, bold]]) {
    const r = merge(base, mine, theirs, minePrevails);
    assert.deepEqual(read(r), ["Head", "one", "two edited"]);
    assert.deepEqual(r.rich.paras, ["<b>one</b>", "two edited"]);
  }
});
