"""De AI-poort: elke verwerking door een taalmodel gaat hierdoor (11 oktober 2026; HANDOVER "AI-poort",
PRODUCTIEGESCHIKTHEID.md punt A2).

"AI native, IP protective": de uitgever bepaalt per soort inhoud waar een taalmodel mag meelezen. Fit dwingt dat hier af,
vlak voor elke aanroep, en legt elke verwerking vast in het logboek (zonder de inhoud zelf).

Begrippen:
- functie: een AI-bevoegdheid uit het beleid (structure, shorten, wireRewrite, ...), per functie aan of uit;
- soort inhoud: "kopij" (ongepubliceerd: aanlevering, schrijfplek, telefoon, nieuwe stukken), "gepubliceerd" (een stuk
  met het metadataveld gepubliceerd aan) en "bureaukopij" (berichten van een persbureau, de wire);
- plaats: "lokaal" (op deze machine: Apple's taalmodel), "klantomgeving" (een model in de omgeving van de uitgever,
  bijvoorbeeld Claude via Amazon Bedrock in het eigen AWS-account; nog niet ingericht) en "extern" (de Anthropic API).

Het beleid (lube/beleid.py, data/ai-beleid.json) zegt per soort inhoud welke plaatsen mogen. Een functie gebruikt het
sterkste toegestane model eerst (klantomgeving, dan extern, dan lokaal); lukt dat niet, dan het volgende toegestane.
Nooit een terugval naar een plaats die niet mag.

Gebruik, rond elke AI-taak:

    with ai.taak("structure", "kopij", stukken=[bestandsnaam], door=actor) as t:
        if t.mag("extern"): ...                     # anders meteen het lokale model of vaste regels

Een taak weigert (ai.Geweigerd) als de functie uit staat of geen enkele plaats voor deze inhoud kan. De uitvoerders
vragen vlak voor de aanroep zelf toestemming: inkorten.client() (extern) en fm.vraag() (lokaal) roepen toestemming()
aan. Buiten een taak, of naar een plaats die niet mag, gooit dat Geweigerd: een nieuwe aanroeper kan de poort niet
vergeten. Na elke aanroep komt een gebeurtenis "ai.verwerkt" in het logboek (functie, soort, plaats, model, stukken,
een hash van wat er werd gestuurd, uitkomst, duur, tokens).
"""
import contextvars
import hashlib
import json
from contextlib import contextmanager

PLAATSEN = ("klantomgeving", "extern", "lokaal")  # ook de volgorde: het sterkste toegestane model eerst
SOORTEN = ("kopij", "gepubliceerd", "bureaukopij")
PLAATS_NAAM = {"lokaal": "op deze machine", "klantomgeving": "in de omgeving van de uitgever", "extern": "extern (Anthropic)"}
SOORT_NAAM = {"kopij": "ongepubliceerde kopij", "gepubliceerd": "gepubliceerde stukken", "bureaukopij": "bureaukopij (wire)"}

# Waar elke functie kan draaien (welke uitvoerders er zijn). Zonder model: geen plaats nodig, alleen aan of uit.
UITVOERDERS = {
    "structure": ("extern", "lokaal"), "headlines": ("extern", "lokaal"), "chapeau": ("extern", "lokaal"),
    "importance": ("extern", "lokaal"), "category": ("extern", "lokaal"), "photoMatch": ("extern",),
    "shorten": ("extern",), "fill": (), "styleClassification": ("extern",), "streamerQuotes": ("lokaal",),
    "wireRewrite": ("extern", "lokaal"), "captions": (),
}
ZONDER_MODEL = {"pagePlanning"}  # kopij over pagina's verdelen: een rekensom in de planner, er leest geen model mee
INGERICHT = {"lokaal", "extern"}  # klantomgeving: nog geen uitvoerder

_taak = contextvars.ContextVar("ai_taak", default=None)


class Geweigerd(Exception):
    """Het AI-beleid staat dit niet toe; de tekst is leesbaar voor de redactie."""


class Taak:
    def __init__(self, functie, soort, stukken, door, plaatsen, beleid, reden=None):
        self.functie, self.soort, self.stukken, self.door = functie, soort, list(stukken or []), door
        self.plaatsen, self.beleid, self.reden = plaatsen, beleid, reden

    def mag(self, plaats):
        return plaats in self.plaatsen


def plaatsen_voor(beleid, functie, soort):
    """De plaatsen waar deze functie deze inhoud mag verwerken, in volgorde (het sterkste toegestane model eerst)."""
    if not (beleid.get("features") or {}).get(functie):
        return []
    if functie in ZONDER_MODEL:
        return ["lokaal"]
    toegestaan = set((beleid.get("plaatsen") or {}).get(soort, []))
    return [p for p in PLAATSEN if p in toegestaan and p in UITVOERDERS.get(functie, ()) and p in INGERICHT]


def beschikbaar(beleid):
    """Per functie en per soort inhoud: kan het (aan, en een toegestane plaats met een uitvoerder)? Voor de planner."""
    alle = list(UITVOERDERS) + sorted(ZONDER_MODEL)
    return {f: {s: plaatsen_voor(beleid, f, s) for s in SOORTEN} for f in alle}


def weigering(beleid, functie, soort):
    """Waarom deze functie deze inhoud niet mag verwerken, of None."""
    if not (beleid.get("features") or {}).get(functie):
        return "staat uit in het AI-beleid"
    if functie not in ZONDER_MODEL and not UITVOERDERS.get(functie):
        return "is nog niet gebouwd"
    if not plaatsen_voor(beleid, functie, soort):
        kan = " of ".join(PLAATS_NAAM[p] for p in UITVOERDERS[functie])
        return f"draait alleen {kan}, en dat staat het AI-beleid voor {SOORT_NAAM[soort]} niet toe"
    return None


@contextmanager
def taak(functie, soort, stukken=(), door=None, weigeren=True):
    """Een AI-taak: weigert als het niet mag; binnen de taak kunnen de uitvoerders toestemming krijgen.
    `weigeren=False` voor een stap met een terugval zonder AI (inlezen met vaste regels, de wire met de originelen):
    dan een taak zonder plaatsen, met de reden in t.reden; elke uitvoerder weigert, de stap doet het zonder model."""
    from lube.beleid import load_ai_policy  # hier: beleid → config, geen kring met inkorten
    if soort not in SOORTEN:
        raise ValueError(f"onbekende soort inhoud: {soort}")
    beleid = load_ai_policy()
    reden = weigering(beleid, functie, soort)
    if reden and weigeren:
        raise Geweigerd(f"{beleid_naam(functie)} {reden}.")
    # Zonder model: de functie mag, maar geen enkele uitvoerder krijgt toestemming (ook het lokale model niet).
    plaatsen = [] if reden or functie in ZONDER_MODEL else plaatsen_voor(beleid, functie, soort)
    t = Taak(functie, soort, stukken, door, plaatsen, beleid,
             f"{beleid_naam(functie)} {reden}" if reden else None)
    token = _taak.set(t)
    try:
        yield t
    finally:
        _taak.reset(token)


def huidige():
    return _taak.get()


def mag(plaats):
    """Mag de lopende taak naar deze plaats? (False buiten een taak.)"""
    t = _taak.get()
    return bool(t and t.mag(plaats))


def toestemming(plaats):
    """Door een uitvoerder vlak voor de aanroep. Geeft de taak, of gooit Geweigerd."""
    t = _taak.get()
    if t is None:
        raise Geweigerd(f"AI-aanroep ({PLAATS_NAAM.get(plaats, plaats)}) buiten de AI-poort (lube/ai.py)")
    if not t.mag(plaats):
        raise Geweigerd(f"{beleid_naam(t.functie)}: {PLAATS_NAAM.get(plaats, plaats)} mag niet voor {SOORT_NAAM[t.soort]}")
    return t


def server_terugval():
    """Mag de externe dienst zelf een ander model kiezen als het gevraagde druk is (Anthropic: fallbacks)?"""
    t = _taak.get()
    return bool(t and t.beleid.get("serverTerugval"))


def vingerafdruk(x):
    """Een hash van wat er naar het model ging: aantoonbaar wat, zonder de inhoud te bewaren."""
    return hashlib.sha256(json.dumps(x, ensure_ascii=False, sort_keys=True, default=str).encode()).hexdigest()[:16]


def vastleggen(t, plaats, model, gestuurd, uitkomst="ok", seconden=None, tokens=None):
    """Een gebeurtenis "ai.verwerkt" in het logboek. Faalt nooit hard: de verwerking zelf is al gebeurd."""
    data = {"functie": t.functie, "soort": t.soort, "plaats": plaats, "model": model, "stukken": t.stukken[:50],
            "vingerafdruk": vingerafdruk(gestuurd), "uitkomst": str(uitkomst)[:300]}
    if seconden is not None:
        data["s"] = round(seconden, 1)
    if tokens:
        data["tokens"] = tokens
    try:
        from lube.logboek import STORE  # hier: het logboek importeert inkorten, inkorten importeert deze module
        STORE.ai_verwerkt(t.door or "systeem", data)
    except Exception as e:  # noqa: BLE001 - geen logboek (losse scripts, tests zonder server): dan het serverlog
        print(f"AI verwerkt (niet in het logboek: {type(e).__name__}): {json.dumps(data, ensure_ascii=False)}", flush=True)


def soort_van(stukken, metadata=None):
    """De soort inhoud van één of meer stukken: gepubliceerd als elk stuk het metadataveld "gepubliceerd" aan heeft,
    anders kopij (de strengste soort telt). `metadata`: editie["metadata"] (stuk-id -> {veld: waarde})."""
    ids = list(stukken)  # een stuk zonder id telt mee, als kopij: onbekend is nooit gepubliceerd
    if ids and metadata is not None and all(i and (metadata.get(i) or {}).get("gepubliceerd") in (True, "ja", "true", 1) for i in ids):
        return "gepubliceerd"
    return "kopij"


def beleid_naam(functie):
    namen = {"structure": "Aanlevering begrijpen", "headlines": "Koppen voorstellen", "chapeau": "Chapeaus voorstellen",
             "importance": "Nieuwswaarde inschatten", "category": "Categorie voorstellen", "photoMatch": "Foto's koppelen",
             "shorten": "Inkorten", "fill": "Aanvullen", "styleClassification": "Alineafuncties herkennen",
             "streamerQuotes": "Citaten voor streamers", "wireRewrite": "AI in plug-ins", "captions": "Bijschriften voorstellen",
             "pagePlanning": "Kopij over pagina's verdelen"}
    return namen.get(functie, functie)
