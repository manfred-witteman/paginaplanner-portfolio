"""De inhoud van een tekstversie, gecontroleerd (11 oktober 2026; HANDOVER "HTML-lek dicht").

Een tekstversie (kop, chapeau, auteur, alinea's) komt binnen uit de planner, van een externe auteur via de schrijflink
en van de vormgever. De planner bewaart naast de platte tekst de opmaak binnen de alinea als HTML (`rich`: vet, cursief,
onderstreept, zachte regeleinde) en toont die in de editor. Tot nu bewaarde de server die HTML zoals hij binnenkwam:
een vervalste aanvraag of een auteur met een schrijflink kon zo code laten draaien in de browser van een redacteur.

Hier gaat elke tekstversie doorheen (store.py: bij het schrijven, en bij het teruglezen ook voor oudere gebeurtenissen):
alleen de bekende velden, begrensd, en in `rich` alleen <b>, <strong>, <i>, <em>, <u> en <br>, zonder attributen. Alle
andere tekst wordt geëscapet. Dezelfde regel staat in de editor (veiligeOpmaak in web/js/editor.js), voor wat er al
staat of via een andere weg binnenkomt.
"""
import html
from html.parser import HTMLParser

TOEGESTAAN = {"b", "strong", "i", "em", "u", "br"}
# Alleen elementen met een sluittag. Een leeg element (embed, img) hoort hier niet: zonder sluittag zou alle tekst erna
# wegvallen. Zulke tags vallen al weg doordat ze niet in TOEGESTAAN staan.
WEG_MET_INHOUD = {"script", "style", "template", "iframe", "object", "noscript", "textarea", "title", "svg", "math"}
MAX_VELD = 2000
MAX_ALINEA = 50_000
MAX_ALINEAS = 5000


class _Schoon(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.uit, self.weg = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in WEG_MET_INHOUD:
            self.weg += 1
        elif not self.weg and tag in TOEGESTAAN:
            self.uit.append("<br>" if tag == "br" else f"<{tag}>")

    def handle_startendtag(self, tag, attrs):
        if not self.weg and tag == "br":
            self.uit.append("<br>")

    def handle_endtag(self, tag):
        if tag in WEG_MET_INHOUD:
            self.weg = max(0, self.weg - 1)
        elif not self.weg and tag in TOEGESTAAN and tag != "br":
            self.uit.append(f"</{tag}>")

    def handle_data(self, data):
        if not self.weg:
            self.uit.append(html.escape(data, quote=False))


def schone_opmaak(s):
    """HTML met alleen vet, cursief, onderstreept en regeleinden, zonder attributen; de rest als tekst."""
    if not isinstance(s, str) or not s:
        return ""
    p = _Schoon()
    p.feed(s[:MAX_ALINEA])
    p.close()
    return "".join(p.uit)


def _tekst(w, n):
    return w[:n] if isinstance(w, str) else ("" if w is None else str(w)[:n])


def schone_inhoud(inhoud):
    """Een tekstversie met alleen bekende velden: kop, chapeau, auteur, alinea's (soort, t, weg, wegReden, idStijl) en de
    opmaak (rich) daarvan, geschoond. Iets dat geen tekstversie is, wordt een lege."""
    i = inhoud if isinstance(inhoud, dict) else {}
    uit = {k: _tekst(i.get(k), MAX_VELD) for k in ("kop", "chapeau", "auteur")}
    paras = []
    for p in (i.get("paras") if isinstance(i.get("paras"), list) else [])[:MAX_ALINEAS]:
        if not isinstance(p, dict):
            continue
        q = {"soort": _tekst(p.get("soort") or "brood", 40), "t": _tekst(p.get("t"), MAX_ALINEA)}
        if p.get("weg"):
            q["weg"] = True
        if p.get("wegReden"):
            q["wegReden"] = _tekst(p["wegReden"], 500)
        if p.get("idStijl"):
            q["idStijl"] = _tekst(p["idStijl"], 200)
        paras.append(q)
    uit["paras"] = paras
    r = i.get("rich")
    if isinstance(r, dict):
        uit["rich"] = {k: schone_opmaak(r.get(k)) for k in ("kop", "chapeau", "auteur")}
        if isinstance(r.get("paras"), list):
            uit["rich"]["paras"] = [schone_opmaak(x) if isinstance(x, str) else None for x in r["paras"][:len(paras)]]
    return uit
