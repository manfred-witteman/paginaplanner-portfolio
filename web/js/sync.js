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
// Zoals _tekst_sleutel op de server: opmaak binnen de alinea (rich) telt (nog) niet mee.
export const tekstSleutel = (t) => t ? [t.kop || "", t.chapeau || "", t.auteur || "", (t.paras || []).map((p) => [p.soort, p.t, !!p.weg])] : null;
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
  if (soort === "tekst") { const k = (e.kortingen || {})[id]; return JSON.stringify([tekstSleutel((e.teksten || {})[id]), k && k.length ? k : null]); }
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
// beide kanten alinea's erbij of eraf), dan null: dan wint de versie van de ander.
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
  const para = (p) => [p.soort, p.t, !!p.weg], rich = (x, i) => ((x.rich || {}).paras || [])[i] ?? null;
  const uit = { kop: kies(B.kop, M.kop, H.kop), chapeau: kies(B.chapeau, M.chapeau, H.chapeau), auteur: kies(B.auteur, M.auteur, H.auteur) };
  const bp = B.paras || [], mp = M.paras || [], hp = H.paras || [];
  let paras, richParas;
  if (bp.length === mp.length && bp.length === hp.length) {
    const vanMij = bp.map((b, i) => (mijVoorrang ? j(para(mp[i])) !== j(para(b)) : j(para(hp[i])) === j(para(b))));
    paras = bp.map((_, i) => (vanMij[i] ? mp[i] : hp[i]));
    richParas = bp.map((_, i) => (vanMij[i] ? rich(M, i) : rich(H, i)));
  } else if (j(mp.map(para)) === j(bp.map(para))) { paras = hp; richParas = (H.rich || {}).paras || null; }
  else if (j(hp.map(para)) === j(bp.map(para))) { paras = mp; richParas = (M.rich || {}).paras || null; }
  else return null;
  const r = (veld) => (uit[veld] === M[veld] ? (M.rich || {})[veld] : (H.rich || {})[veld]) || "";
  return { ...uit, paras: kloon(paras), ...(richParas ? { rich: { kop: r("kop"), chapeau: r("chapeau"), auteur: r("auteur"), paras: kloon(richParas) } } : {}) };
}
