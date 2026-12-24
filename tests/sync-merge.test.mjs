// Portfolio tests of the original web/js/sync.js with synthetic editions.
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
