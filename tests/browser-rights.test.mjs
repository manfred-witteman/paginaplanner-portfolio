import test from "node:test";
import assert from "node:assert/strict";
import { T } from "../web/js/toestand.js";
import { mag, weigering, magBewerken, zelfdePersoon } from "../web/js/rechten.js";

function fixture() {
  T.WIE = "Test editor";
  T.ACCOUNT = { id: "synthetic-editor" };
  T.RECHTEN = ["tekst.bewerken"];
  T.RECHTENREGELS = {
    bewerkrechten: ["tekst.bewerken"],
    eigenaarNodig: ["tekst.bewerken"],
    uitleg: { "foto.kiezen": "Your role cannot select a photo" },
  };
}

test("An owned article is editable", () => {
  fixture();
  assert.equal(mag("tekst.bewerken", { stuk: "fictional", eigenaar: "Test editor", eigenaarId: "synthetic-editor" }), true);
  assert.equal(magBewerken(), true);
});
test("A missing permission gives a readable reason", () => {
  fixture();
  assert.deepEqual(weigering("foto.kiezen"), { recht: "foto.kiezen", reden: "Your role cannot select a photo" });
});
test("A different owner is explained without offering an unauthorized action", () => {
  fixture();
  const result = weigering("tekst.bewerken", { stuk: "fictional", eigenaar: "Another editor", eigenaarId: "synthetic-other" });
  assert.equal(result.door, "Another editor");
  assert.match(result.reden, /toegewezen/);
});
test("Account identity survives a display name change and distinct accounts stay distinct", () => {
  assert.equal(zelfdePersoon("Old name", "a", "New name", "a"), true);
  assert.equal(zelfdePersoon("Same name", "a", "Same name", "b"), false);
});
