// Portfolio excerpt of the original indesign/render.jsx (3,061 lines, ExtendScript/ES3, runs inside Adobe InDesign).
// The three marked passages are verbatim. Helpers they call but that are not shown: log, zet (recompose), toJSON, style,
// stijlId, G (page grid), lastFill (how full a paragraph's last line is) and emptyLines (unused lines in the frame).
// Not runnable in InDesign by itself; tests/copyfit.test.mjs runs it against a simulated text frame.

// ===== original lines 513-523: copyfit policy =====
function copyfitRule(id) {
    var rs = job.copyfit && job.copyfit.rules ? job.copyfit.rules : [];
    for (var i = 0; i < rs.length; i++) if (rs[i].id === id) return rs[i];
    return null;
}
function copyfitOn(id, terug) { var r = copyfitRule(id); return r ? !!r.enabled : terug; }
function copyfitVal(id, terug) { var r = copyfitRule(id); return r && r.value !== undefined ? Number(r.value) : terug; }
function copyfitIterations() { return copyfitOn("maxIteraties", true) ? Math.max(1, Math.round(copyfitVal("maxIteraties", 7))) : 7; }
function copyfitVoorkeur() { var r = copyfitRule("voorkeurPassing"); return r && r.enabled ? String(r.choice || "over") : ""; }
function copyfitVoorkeurMax() { return copyfitVoorkeur() ? Math.max(1, copyfitVal("voorkeurPassing", 1)) : 0; }
function copyfitTarget() { return 0; } // passend is altijd het doel; overset is alleen de voorkeur boven underset

// ===== original lines 825-1098: finding and repairing typesetting problems =====
function fmt(v) { return v > 0 ? "+" + v : "\u2212" + (-v); }
function fitbaar(p) {
    return !!fitbareRol(p);
}
function fitbareRol(p) {
    if (!p || !p.isValid) return null;
    var roles = ["brood", "brood-eerste", "intro"], pid;
    try { pid = p.appliedParagraphStyle.id; } catch (_) { return null; }
    for (var i = 0; i < roles.length; i++) if (pid === stijlId(roles[i])) return roles[i];
    return null;
}

function lineIsLast(ln) { var L = ln.paragraphs[0].lines; return L.length > 1 && L[-1].insertionPoints[0].index === ln.insertionPoints[0].index; }
function lineIsFirst(ln) { var L = ln.paragraphs[0].lines; return L.length > 1 && L[0].insertionPoints[0].index === ln.insertionPoints[0].index; }

// Hoerenjong: laatste regel van een alinea bovenaan een kolom. Weeskind: eerste regel van een alinea onderaan een kolom.
// Los woord: laatste regel van een alinea met maar \u00E9\u00E9n woord (of een woorddeel) erop.
// De zetproblemen tellen gebeurt bij elke passingpoging (tientallen keren per artikel). De oude telling vraagt InDesign
// per alinea en per regel om gegevens (34 ms per kader, een kwart van de opmaaktijd; profiel 4 oktober 2026). De
// bulktelling haalt regels, alinea's en rollen van kader en story in een handvol aanroepen op en past dezelfde regels
// toe, in dezelfde volgorde, met dezelfde alinea's als uitkomst. Een fout valt terug op de oude telling.
// job.fitOud (data/fit-oud): altijd de oude. job.fitControle (data/fit-controle): beide, elk verschil in het log, en de
// oude uitkomst gebruiken. (De eerdere "snelle telling" van 28 september faalde altijd stil en viel terug op de oude.)
function problems(frame) {
    if (job.fitOud) return problemsOud(frame);
    var t0 = new Date().getTime(), snel = null;
    try { snel = problemsBatch(frame); } catch (e) { log("      zetproblemen: bulktelling faalde (" + e + "), oude telling gebruikt"); return problemsOud(frame); }
    FIT_T_SNEL += new Date().getTime() - t0;
    if (!job.fitControle) return snel;
    t0 = new Date().getTime();
    var oud = problemsOud(frame);
    FIT_T_OUD += new Date().getTime() - t0;
    var a = problemSleutels(oud), b = problemSleutels(snel);
    if (a !== b) log("      fitcontrole: VERSCHIL oud [" + a + "] bulk [" + b + "]");
    else FIT_CONTROLE_GELIJK++;
    return oud;
}
var FIT_CONTROLE_GELIJK = 0, FIT_T_SNEL = 0, FIT_T_OUD = 0;
function problemSleutels(lijst) {
    var u = [];
    for (var i = 0; i < lijst.length; i++) u.push(lijst[i].t + "/" + lijst[i].c + "/" + lijst[i].p.insertionPoints[0].index);
    return u.join(",");
}
// Aantal woorden op een regel zoals InDesign ze telt: stukken tussen spaties (einde alinea en harde returns eraf).
function woordenOpRegel(t) {
    t = String(t).replace(/[\r\n\u2028\u2029\u000A]+$/, "").replace(/^[ \t]+|[ \t]+$/g, "");
    return t ? t.split(/[ \t]+/).length : 0;
}
function alsLijst(x) { return x instanceof Array ? x : [x]; }

// Rol (brood, brood-eerste, intro of geen) per alinea van een story: dezelfde uitkomst als fitbareRol per alinea, maar
// in een paar aanroepen. Tijdens een passing (fitStory) onthouden: stijlen veranderen dan niet, en de rol werd ~900
// keer per opmaak opnieuw gevraagd (12% van de opmaaktijd). Buiten een passing steeds vers.
var ROL_IN_PASSING = null;
function rollenVan(story) {
    var id = story.id, n = story.paragraphs.length, R = ROL_IN_PASSING;
    if (R && R.doc === doc && R.id === id && R.n === n) return R.rollen;
    var st = n ? alsLijst(story.paragraphs.everyItem().appliedParagraphStyle) : [];
    var rollen = [], perId = {}, namen = ["brood", "brood-eerste", "intro"];
    for (var r = namen.length - 1; r >= 0; r--) { var sid = stijlId(namen[r]); if (sid !== -1) perId[sid] = namen[r]; } // eerste rol wint, net als fitbareRol
    for (var i = 0; i < st.length; i++) { var rol = null; try { rol = perId[st[i].id] || null; } catch (_) {} rollen.push(rol); }
    if (R) ROL_IN_PASSING = { doc: doc, id: id, n: n, rollen: rollen };
    return rollen;
}
function rolNr(ctx, n) {
    var r = rollenVan(ctx.frame.parentStory);
    return n >= 0 && n < r.length ? r[n] : null;
}
function metRollen(fn) {
    return function () { var vorige = ROL_IN_PASSING; ROL_IN_PASSING = {}; try { return fn.apply(this, arguments); } finally { ROL_IN_PASSING = vorige; } };
}

// Dezelfde regels als problemsOud, uit bulkgegevens. Per regel van het kader: bij welke alinea hij hoort, en of hij de
// eerste of laatste regel van die alinea is (begin en eind vergeleken met de alinea's in de story).
function problemsBatch(frame) {
    var out = [], story = frame.parentStory, nl = frame.lines.length;
    if (!nl) return out;
    // Begin (index) en lengte, niet insertionPoints: die laten InDesign bij een lange story met overlopende tekst alle
    // tekenposities ophalen (4 oktober 2026: op een Geo-artikel 88 regels te lang trager dan de oude telling).
    var fl = frame.lines.everyItem(), i;
    var ls = alsLijst(fl.index), lLen = alsLijst(fl.length), le = [];
    var x0 = alsLijst(fl.horizontalOffset), x1 = alsLijst(fl.endHorizontalOffset);
    var pa = story.paragraphs.everyItem();
    var ps = alsLijst(pa.index), pLen = alsLijst(pa.length), pe = [];
    for (i = 0; i < ls.length; i++) le.push(ls[i] + lLen[i]);
    for (i = 0; i < ps.length; i++) pe.push(ps[i] + pLen[i]);
    var rollen = rollenVan(story);
    if (rollen.length !== ps.length || ls.length !== nl || lLen.length !== nl || pLen.length !== ps.length) throw Error("telling loopt uiteen");
    var inKader = {}, fp = alsLijst(frame.paragraphs.everyItem().index);
    for (i = 0; i < fp.length; i++) inKader[fp[i]] = true; // de alinea's die problemsOud doorloopt
    var paraVan = function (idx) { var lo = 0, hi = ps.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (ps[m] <= idx) lo = m; else hi = m - 1; } return lo; };
    var q = [], eerste = [], laatste = [], regelBij = {};
    for (i = 0; i < nl; i++) { q[i] = paraVan(ls[i]); eerste[i] = ls[i] === ps[q[i]]; laatste[i] = le[i] === pe[q[i]]; regelBij[ls[i]] = i; }
    // Los woord: laatste regel (van een alinea met minstens twee regels) staat in dit kader, met één woord of heel kort.
    for (i = 0; i < nl; i++) {
        if (!laatste[i] || eerste[i] || !rollen[q[i]] || !inKader[ps[q[i]]]) continue;
        if ((x1[i] - x0[i]) < 0.2 * G.colW || frame.lines[i].words.length <= 1) out.push({ t: "los woord", c: -1, p: story.paragraphs[q[i]] });
    }
    var cols = frame.textColumns, nc = cols.length, vorig = !!frame.previousTextFrame, gevuld = [], c;
    for (c = 0; c < nc; c++) gevuld[c] = cols[c].lines.length > 0;
    for (c = 0; c < nc; c++) {
        if (!gevuld[c]) continue;
        var CL = cols[c].lines;
        var f = regelBij[CL.firstItem().index], l = regelBij[CL.lastItem().index];
        if (f === undefined || l === undefined) throw Error("kolomregel niet in het kader");
        if ((c > 0 || vorig) && rollen[q[f]] && laatste[f] && !eerste[f]) out.push({ t: "hoerenjong", c: c, p: story.paragraphs[q[f]] });
        if (c < nc - 1 && gevuld[c + 1] && rollen[q[l]] && eerste[l] && !laatste[l]) out.push({ t: "weeskind", c: c, p: story.paragraphs[q[l]] });
    }
    return out;
}
function problemsOud(frame) {
    var out = [], cols = frame.textColumns;
    var P = frame.paragraphs.everyItem().getElements();
    for (var i = 0; i < P.length; i++) {
        var p = P[i]; if (!fitbaar(p)) continue;
        try {
            var L2 = p.lines; if (L2.length < 2) continue;
            var ln = L2[-1];
            if (!ln.parentTextFrames.length || ln.parentTextFrames[0].id !== frame.id) continue;
            if (ln.words.length <= 1 || (ln.endHorizontalOffset - ln.horizontalOffset) < 0.2 * G.colW) out.push({ t: "los woord", c: -1, p: p });
        } catch (e) {} // laatste regel niet gezet (loopt over): geen zetfout in dit kader
    }
    for (var c = 0; c < cols.length; c++) {
        var L = cols[c].lines; if (!L.length) continue;
        var f = L[0], l = L[L.length - 1];
        if ((c > 0 || frame.previousTextFrame) && fitbaar(f.paragraphs[0]) && lineIsLast(f)) out.push({ t: "hoerenjong", c: c, p: f.paragraphs[0] });
        if (c < cols.length - 1 && cols[c + 1].lines.length && fitbaar(l.paragraphs[0]) && lineIsFirst(l)) out.push({ t: "weeskind", c: c, p: l.paragraphs[0] });
    }
    return out;
}

function paraNo(ctx, p) {
    var idx = p.insertionPoints[0].index;
    for (var i = 0; i < ctx.starts.length; i++) if (ctx.starts[i] === idx) return i;
    return -1;
}

function chainProblems(frame) {
    var n = problems(frame).length, f = frame.previousTextFrame;
    while (f && f.isValid) { n += problems(f).length; f = f.previousTextFrame; }
    return n;
}
function evalState(ctx) {
    // InDesign kan bij een hercompositie bestaande Story- en Paragraph-wrappers ongeldig maken. Alleen stabiele
    // alineanummers bewaren; het actuele DOM-object steeds opnieuw via het tekstkader ophalen.
    ctx.story = ctx.frame.parentStory;
    zet(ctx.story);
    var over = ctx.tmp.lines.length;
    return { over: over, probs: chainProblems(ctx.frame), under: over ? 0 : emptyLines(ctx.frame, ctx.bottom, ctx.hinder) };
}
// Na het terugzetten van een afgewezen proef: alleen hercomponeren. De toestand is dan weer ctx.s; die opnieuw tellen
// (zetproblemen, lege regels) gaf hetzelfde en werd weggegooid.
function herzet(ctx) { ctx.story = ctx.frame.parentStory; zet(ctx.story); }
function versePara(ctx, n) {
    try {
        if (n < 0 || !ctx.frame || !ctx.frame.isValid) return null;
        ctx.story = ctx.frame.parentStory;
        var p = ctx.story.paragraphs.item(n);
        return p && p.isValid ? p : null;
    } catch (_) { return null; }
}

// Zet de spati\u00EBring van een alinea; houdt het alleen als accept(nieuwe toestand) waar is.
function tryTrack(ctx, n, value, accept) {
    var p = versePara(ctx, n); if (!p) { if (job.debugFit) log("      tryTrack " + n + " " + value + ": geen alinea"); return false; }
    try { if (!rolNr(ctx, n) || p.tracking === value) { if (job.debugFit) log("      tryTrack " + n + " " + value + ": overgeslagen, fitbaar " + fitbaar(p) + ", tracking " + p.tracking + " (" + typeof p.tracking + ")"); return false; } }
    catch (e) { if (job.debugFit) log("      tryTrack " + n + " " + value + ": fout " + e); return false; }
    return tryProps(ctx, n, { tracking: value }, accept);
}
function tryProps(ctx, n, props, accept) {
    var p = versePara(ctx, n); if (!p) return false;
    if (!rolNr(ctx, n)) return false;
    var old = {}, k, stijl = "", rol = rolNr(ctx, n) || "", basisTracking = 0, regels = 0, tekens = 0, laatsteVulling = 0, pogingT0 = new Date().getTime();
    try {
        stijl = p.appliedParagraphStyle.name; basisTracking = Number(p.appliedParagraphStyle.tracking);
        regels = p.lines.length; tekens = p.characters.length; laatsteVulling = Math.round(lastFill(p, G.colW) * 100) / 100;
    } catch (_) {}
    try { for (k in props) { p = versePara(ctx, n); if (!p) return false; old[k] = p[k]; } }
    catch (e) { log("      poging overgeslagen: " + e); return false; }
    // Een alinea-verwijzing kan ongeldig worden als tekst tijdens het passen naar een ander kader schuift ("object no
    // longer exists"). Dan deze poging overslaan in plaats van het hele blok op "fout" te zetten.
    try { zetPropsPara(ctx, n, props); }
    catch (e) {
        log("      poging overgeslagen: " + e);
        if (ctx.telemetry) ctx.telemetry.push({ regel: ctx.regel || "", alinea: n + 1, rol: rol, stijl: stijl, regels: regels, tekens: tekens, laatsteVulling: laatsteVulling, props: props, basisTracking: basisTracking,
                                               voor: ctx.s, fout: String(e), duurMs: new Date().getTime() - pogingT0, geaccepteerd: false });
        try { zetPropsPara(ctx, n, old); } catch (_) {}
        try { herzet(ctx); } catch (_) {}
        return false;
    }
    var st = evalState(ctx);
    if (job.debugFit) { p = versePara(ctx, n); log("      probeer alinea " + n + " " + toJSON(props) + " -> over " + st.over + " (was " + ctx.s.over + ") probs " + st.probs + " (was " + ctx.s.probs + ") regels " + (p ? p.lines.length : "?")); }
    var ok = accept(st, ctx.s);
    if (ctx.telemetry) ctx.telemetry.push({ regel: ctx.regel || "", alinea: n + 1, rol: rol, stijl: stijl, regels: regels, tekens: tekens, laatsteVulling: laatsteVulling, props: props, basisTracking: basisTracking,
                                           voor: ctx.s, na: st, duurMs: new Date().getTime() - pogingT0, geaccepteerd: ok });
    if (ok) { ctx.s = st; return true; }
    try { zetPropsPara(ctx, n, old); } catch (e) { log("      terugzetten overgeslagen: " + e); }
    try { herzet(ctx); } catch (_) {}
    return false;
}
// Eigenschappen die van elkaar afhangen (woordspati\u00EBring: minimum <= gewenst <= maximum) weigert InDesign met
// "Data is out of range" als ze tussentijds tegenstrijdig zijn, bijv. van krap naar ruim met het minimum eerst.
// Lukt de volgorde niet, dan in omgekeerde volgorde: omhoog eerst het maximum, omlaag eerst het minimum.
function zetProps(p, props) {
    var ks = [], k, i;
    for (k in props) ks.push(k);
    try { for (i = 0; i < ks.length; i++) p[ks[i]] = props[ks[i]]; }
    catch (e) { ks.reverse(); for (i = 0; i < ks.length; i++) p[ks[i]] = props[ks[i]]; }
}
// Dezelfde bewerking tijdens het passen, maar met een verse alinea-wrapper vóór iedere eigenschap. Een wijziging in
// tracking of woordspatiëring kan InDesign direct laten hercomponeren en daarmee juist de gebruikte wrapper beëindigen.
function zetPropsPara(ctx, n, props) {
    var ks = [], k, i, p;
    for (k in props) ks.push(k);
    try {
        for (i = 0; i < ks.length; i++) { p = versePara(ctx, n); if (!p) throw new Error("alinea bestaat niet meer"); p[ks[i]] = props[ks[i]]; }
    } catch (e) {
        ks.reverse();
        for (i = 0; i < ks.length; i++) { p = versePara(ctx, n); if (!p) throw e; p[ks[i]] = props[ks[i]]; }
    }
}
function hygiene(ctx, info) {
    for (var it = 0; it < copyfitIterations() * 2; it++) {
        var pr = problems(ctx.frame), pf = ctx.frame.previousTextFrame;
        while (pf && pf.isValid) { pr = problems(pf).concat(pr); pf = pf.previousTextFrame; }
        if (job.debugFit) { var pn = []; for (var dq = 0; dq < pr.length; dq++) pn.push(paraNo(ctx, pr[dq].p)); log("      hygiene " + it + ": " + problemSleutels(pr) + " -> alinea " + pn.join(",") + " | starts " + ctx.starts.join(",") + " | over " + ctx.s.over + " probs " + ctx.s.probs); }
        var x = null, n = -1;
        for (var q = 0; q < pr.length && !x; q++) { var nq = paraNo(ctx, pr[q].p); if (!ctx.skip[pr[q].t + nq]) { x = pr[q]; n = nq; } }
        if (!x) return;
        if (!x.p || !x.p.isValid) { ctx.skip[x.t + n] = true; continue; }
        var prev = n > 0 ? n - 1 : -1;
        // Haakjes om de geneste ?: zijn nodig: ExtendScript leest a ? b : c ? d : e als (a ? b : c) ? d : e.
        var tries = x.t === "hoerenjong" ? [[n, -8], [n, -15], [n, 8], [prev, 8], [prev, -8], [n, 15]]
            : (x.t === "weeskind" ? [[prev, -8], [prev, -15], [prev, 8], [n, 8], [n, -8]]
            : [[n, -5], [n, 5], [n, -10], [n, 10], [n, -15], [n, 15]]);
        var waar = x.t === "los woord" ? "alinea " + (n + 1) : "kolom " + (x.c + 1);
        var done = false;
        for (var k = 0; k < tries.length && !done; k++) {
            if (tryTrack(ctx, tries[k][0], tries[k][1], function (st, was) { return st.probs < was.probs && st.over <= was.over; })) {
                info.ingrepen.push(x.t + " " + waar + " opgelost" + (x.t === "los woord" ? "" : ": alinea " + (tries[k][0] + 1)) + ", spati\u00EBring " + fmt(tries[k][1]));
                done = true;
            }
        }
        var xp = versePara(ctx, n);
        if (!xp) { ctx.skip[x.t + n] = true; continue; }
        if (!done && x.t === "los woord" && copyfitOn("laatsteWoordenBijeen", true) && xp.words.length > 2) {
            // "Niet afbreken" op de laatste twee woorden: tekenopmaak, geen tekstwijziging.
            var laatste = xp.characters.itemByRange(xp.words[-2].characters[0], xp.words[-1].characters[-1]);
            laatste.noBreak = true;
            var st0 = evalState(ctx);
            if (st0.probs < ctx.s.probs && st0.over <= ctx.s.over) {
                ctx.s = st0; done = true;
                info.ingrepen.push("los woord alinea " + (n + 1) + " opgelost: laatste twee woorden bij elkaar gehouden");
            } else { try { xp = versePara(ctx, n); if (xp) xp.characters.itemByRange(xp.words[-2].characters[0], xp.words[-1].characters[-1]).noBreak = false; } catch (_) {} herzet(ctx); }
        }
        if (!done && x.t === "los woord") {
            ctx.skip[x.t + n] = true;
            info.ingrepen.push("los woord in alinea " + (n + 1) + " niet op te lossen met spati\u00EBring");
        } else if (!done && copyfitOn("regelsBijeenhouden", true)) {
            // Laatste redmiddel: InDesign de regels laten bijeenhouden; dat kost een regel wit.
            try {
                xp = versePara(ctx, n); if (!xp) throw new Error("alinea bestaat niet meer");
                xp.keepLinesTogether = true;
                if (x.t === "hoerenjong") xp.keepLastLines = 2; else xp.keepFirstLines = 2;
            } catch (e) { log("      bijeenhouden overgeslagen: " + e); }
            ctx.s = evalState(ctx);
            ctx.skip[x.t + n] = true;
            info.ingrepen.push(x.t + " kolom " + (x.c + 1) + ": regel doorgeschoven, kost een regel wit");
        } else if (!done) {
            ctx.skip[x.t + n] = true;
            info.ingrepen.push(x.t + " in alinea " + (n + 1) + " niet opgelost; bijeenhouden is uitgeschakeld");
        }
    }
}

// ===== original lines 1210-1257: winning or filling lines with tracking =====
function copyfitCandidates(ctx) {
    var out = [];
    for (var i = 0; i < ctx.ps.length; i++) if (rolNr(ctx, i)) out.push({ i: i, f: lastFill(ctx.ps[i], G.colW) });
    return out;
}
function copyfitAfstand(st, doel) {
    if (!st.over && !st.under) return 0;
    var voorkeur = copyfitVoorkeur(), max = copyfitVoorkeurMax();
    if (voorkeur === "over") {
        if (st.over > 0) return st.over <= max ? 10 + st.over : 1000 + st.over * 100;
        return 100 + st.under;
    }
    if (voorkeur === "under") {
        if (st.under > 0) return st.under <= max ? 10 + st.under : 1000 + st.under * 100;
        return 100 + st.over;
    }
    if (st.over > 0) return 1000 + st.over * 100;
    return st.under;
}
function copyfitKrapper(ctx, info) {
    var doel = copyfitTarget(); if (ctx.s.over <= doel) return;
    var cand = copyfitCandidates(ctx), max = Math.max(0, copyfitVal("trackingKrapper", 15));
    cand.sort(function (a, b) { return a.f - b.f || a.i - b.i; }); // bij gelijke vulling op volgorde: ExtendScript sorteert niet stabiel
    for (var c = 0; c < cand.length && ctx.s.over > doel; c++) {
        if (cand[c].f > 0.6) break;
        var p = versePara(ctx, cand[c].i), basis = p ? Number(p.appliedParagraphStyle.tracking) : 0;
        var vals = [basis - Math.min(10, max), basis - max];
        for (var v = 0; v < vals.length; v++) {
            if (v && vals[v] === vals[v - 1]) continue;
            if (tryTrack(ctx, cand[c].i, vals[v], function (st, was) { return copyfitAfstand(st, doel) < copyfitAfstand(was, doel) && st.probs <= was.probs; })) {
                info.ingrepen.push("alinea " + (cand[c].i + 1) + ": tracking " + fmt(vals[v] - basis) + ", regel gewonnen"); break;
            }
        }
    }
}
function copyfitRuimer(ctx, info) {
    var doel = copyfitTarget(); if (ctx.s.over > doel || (ctx.s.over === doel && !ctx.s.under)) return;
    var cand = copyfitCandidates(ctx), max = Math.max(0, copyfitVal("trackingRuimer", 15));
    cand.sort(function (a, b) { return b.f - a.f || a.i - b.i; });
    var passes = [[0.8, Math.min(10, max)], [0.6, max]];
    for (var z = 0; z < passes.length && copyfitAfstand(ctx.s, doel) > 0; z++) for (var c = 0; c < cand.length; c++) {
        if (cand[c].f < passes[z][0]) break;
        var p = versePara(ctx, cand[c].i), basis = p ? Number(p.appliedParagraphStyle.tracking) : 0, value = basis + passes[z][1];
        if (!p || p.tracking > basis || !passes[z][1]) continue;
        if (tryTrack(ctx, cand[c].i, value, function (st, was) { return copyfitAfstand(st, doel) < copyfitAfstand(was, doel) && st.probs <= was.probs; }))
            info.ingrepen.push("alinea " + (cand[c].i + 1) + ": tracking +" + passes[z][1] + ", regel gevuld");
    }
}
