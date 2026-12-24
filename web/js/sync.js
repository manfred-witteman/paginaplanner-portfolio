// Gedeelde HTTP-laag voor de planner. Verzoeken annuleren zich bij timeout of bij annuleren door de aanroeper.
export async function api(url, body, opts = {}) {
  const ctl = new AbortController(), timer = opts.timeout ? setTimeout(() => ctl.abort("timeout"), opts.timeout) : null;
  if (opts.signal) opts.signal.addEventListener("abort", () => ctl.abort("gestopt"));
  try {
    const headers = {};
    if (body) headers["Content-Type"] = "application/json";
    const r = await fetch(url, { headers, ...(body ? { method: "POST", body: JSON.stringify(body) } : {}), signal: ctl.signal });
    if (r.status === 401) { // sessie verlopen of uitgelogd (elders): opnieuw inloggen en dan terug naar hier
      location.href = "/login?terug=" + encodeURIComponent(location.pathname + location.search);
      throw new Error("niet ingelogd");
    }
    const result = await r.json();
    if (url === "/api/render") {
      // Diagnostic only: no article text or request body is logged. Keep the request ID to match the server log.
      console.info("[Paginaplanner render]", {
        requestId: r.headers.get("X-Render-Id") || result.renderId || null,
        httpStatus: r.status,
        requestedPages: body?.paginas || null,
        returnedPages: (result.pages || []).map((p) => ({ index: p.index, number: p.nummer, jpg: p.jpg || null })),
        errors: result.fouten || null,
        seconds: result.seconden ?? null,
      });
    }
    return result;
  } finally { if (timer) clearTimeout(timer); }
}

// Eenheden en conflictregels voor live samenwerken.
// feiten: feitenblok per artikel. fotoBijschrift en fotoCredit: per foto (bestand) in het stuk; zie lube/editie.met_bijschrift.
export const SYNC_META = ["belang", "categorie", "fotoKeuze", "fotoBijschrift", "fotoCredit", "feiten", "metadata"];
const PER_FOTO = new Set(["fotoBijschrift", "fotoCredit"]); // samenvoegen per foto: twee foto's van één stuk botsen niet
export const kloon = (x) => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
// Zoals _tekst_sleutel op de server: zonder de opmaak binnen de alinea (rich). Die telt mee via opmaakSleutel.
export const tekstSleutel = (t) => t ? [t.kop || "", t.chapeau || "", t.auteur || "", (t.paras || []).map((p) => [p.soort, p.t, !!p.weg])] : null;
// Opmaak telt alleen als er echt iets is opgemaakt: geen rich, of rich met enkel platte tekst, is hetzelfde.
// De browser schrijft een harde spatie als &nbsp;, de server als teken: ook hetzelfde.
const opmaak = (html) => /<(b|strong|i|em|u|br)\b/i.test(html || "") ? html.replace(/&nbsp;/g, "\u00a0") : null;
const opmaakSleutel = (t) => {
  const r = (t && t.rich) || {};
  return [opmaak(r.kop), opmaak(r.chapeau), opmaak(r.auteur), ((t && t.paras) || []).map((_, i) => opmaak((r.paras || [])[i]))];
};
export function syncUnits(...eds) {
  const u = new Set();
  eds.forEach((e) => {
    if (!e) return;
    (e.paginas || []).forEach((p) => u.add("pagina:" + p.id)); // per pagina-id (store.py), niet per plek
    [...Object.keys(e.teksten || {}), ...Object.keys(e.kortingen || {})].forEach((aid) => u.add("tekst:" + aid));
    SYNC_META.forEach((f) => Object.keys(e[f] || {}).forEach((aid) => u.add("artmeta:" + aid)));
  });
  return [...u];
}
export function waarde(e, u) {
  const [soort, id] = u.split(/:(.*)/);
  if (soort === "pagina") return JSON.stringify(((e.paginas || []).find((p) => p.id === id) || {}).blocks ?? null);
  if (soort === "tekst") { const k = (e.kortingen || {})[id]; const t = (e.teksten || {})[id]; return JSON.stringify([tekstSleutel(t), k && k.length ? k : null, opmaakSleutel(t)]); }
  return JSON.stringify(SYNC_META.map((f) => (e[f] || {})[id] ?? null));
}
export function neem(doel, bron, u) {
  const [soort, id] = u.split(/:(.*)/);
  if (soort === "pagina") {
    const d = doel.paginas.find((p) => p.id === id);
    if (d) d.blocks = kloon((bron.paginas.find((p) => p.id === id) || {}).blocks) || [];
    return;
  }
  (soort === "tekst" ? ["teksten", "kortingen"] : SYNC_META).forEach((f) => {
    doel[f] = doel[f] || {};
    const v = (bron[f] || {})[id];
    if (v === undefined || v === null) delete doel[f][id]; else doel[f][id] = kloon(v);
  });
}
// Drie-weg samenvoegen als een ander intussen hetzelfde stuk wijzigde (de server weigerde jouw versie): wat alleen jij
// veranderde, blijft van jou; wat alleen de ander veranderde, komt erbij; veranderden jullie hetzelfde veld of dezelfde
// alinea, dan wint de ander (die was eerst), behalve tegenover de vormgever: dan wint de redactie (afspraak van
// 27 september). Per alinea als de indeling in alinea's aan beide kanten gelijk bleef. Lukt het niet (AI-rondes,
// beide kanten alinea's erbij of eraf, of een kant verplaatste alinea's), dan null: dan wint de versie van de ander.
// Alinea's hebben geen id. Een alinea die is verplaatst én bewerkt, is daarom niet als verplaatst te herkennen.
// Verschoof deze kant een alinea? Dan staat een alinea uit de basis nu op een andere plek, en niet meer op de oude.
// Evenveel alinea's zegt niets: omwisselen, of er een weghalen en een toevoegen, houdt het aantal gelijk.
const verschoven = (basis, kant) => kant.some((p, i) => p !== basis[i] && basis.some((b, k) => b === p && kant[k] !== b));
export function drieweg(u, basis, mijn, hun, mijVoorrang = false, tekstBasis = {}) {
  const [soort, id] = u.split(/:(.*)/), j = JSON.stringify;
  const kies = mijVoorrang ? (b, m, h) => (j(m) === j(b) ? h : m) : (b, m, h) => (j(h) === j(b) ? m : h);
  if (soort === "artmeta") {
    const uit = {};
    SYNC_META.forEach((f) => {
      const b = (basis[f] || {})[id] ?? null, m = (mijn[f] || {})[id] ?? null, h = (hun[f] || {})[id] ?? null;
      if (!PER_FOTO.has(f)) { uit[f] = kies(b, m, h); return; }
      const per = {};
      new Set([...Object.keys(b || {}), ...Object.keys(m || {}), ...Object.keys(h || {})]).forEach((k) => {
        const v = kies((b || {})[k] ?? null, (m || {})[k] ?? null, (h || {})[k] ?? null); if (v !== null) per[k] = v;
      });
      uit[f] = Object.keys(per).length ? per : null;
    });
    return uit;
  }
  if (soort !== "tekst" || ((mijn.kortingen || {})[id] || []).length || ((hun.kortingen || {})[id] || []).length) return null;
  const B = (basis.teksten || {})[id] || tekstBasis[id], M = (mijn.teksten || {})[id], H = (hun.teksten || {})[id];
  if (!B || !M || !H) return null;
  const rich = (x, i) => ((x.rich || {}).paras || [])[i] ?? null;
  const mijnWint = (b, m, h) => (mijVoorrang ? m !== b : h === b);
  // Koppen: tekst en opmaak horen bij elkaar en komen van dezelfde kant.
  const uit = {}, richUit = {};
  for (const veld of ["kop", "chapeau", "auteur"]) {
    const sleutel = (x) => j([x[veld] || "", opmaak((x.rich || {})[veld])]);
    const van = mijnWint(sleutel(B), sleutel(M), sleutel(H)) ? M : H;
    uit[veld] = van[veld]; richUit[veld] = (van.rich || {})[veld] || "";
  }
  const alineas = (x) => (x.paras || []).map((p, i) => j([p.soort, p.t, !!p.weg, opmaak(rich(x, i))]));
  const bp = alineas(B), mp = alineas(M), hp = alineas(H);
  let bron; // per alinea: van welke kant
  if (j(hp) === j(bp)) bron = mp.map(() => M);
  else if (j(mp) === j(bp) || j(mp) === j(hp)) bron = hp.map(() => H);
  else if (bp.length === mp.length && bp.length === hp.length && !verschoven(bp, mp) && !verschoven(bp, hp)) bron = bp.map((b, i) => (mijnWint(b, mp[i], hp[i]) ? M : H));
  else return null;
  return { ...uit, paras: kloon(bron.map((x, i) => x.paras[i])), rich: { ...richUit, paras: bron.map((x, i) => rich(x, i)) } };
}
