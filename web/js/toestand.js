// De toestand van de planner, op één plek (stap 4 van het toestandsmodel, 11 oktober 2026; zie HANDOVER "Toestandsmodel").
// Alles wat de planner onthoudt terwijl hij draait: de editie en de kopij, wat er gekozen is, de weergave, de opmaak, opslaan
// en samenwerken, de sessie. web/planner.js en de modules (editor, pagina, fotobrowser, instellingen) lezen en schrijven T
// rechtstreeks; tot deze stap stond dit in 120 losse variabelen in planner.js, met 63 getters en setters om erbij te kunnen.
// Velden met "(planner.js)" krijgen hun beginwaarde bij het starten van de planner, op hun oude plek.
export const T = {
  // ── Document: de editie, de kopij en wat de server als laatste zei
  // wat de server bij het starten stuurt: InDesign-profielen, indelingen, plug-ins, Geo-templates, beleid
  D: undefined,
  // de editie zoals deze planner haar nu heeft, met eigen werk dat nog niet is opgeslagen
  ed: undefined,
  // de editie zoals de server haar het laatst gaf; wat ed daarvan afwijkt, is eigen werk (eigenUnits)
  edBasis: null,
  // de kopij: alle stukken, in volgorde
  arts: undefined,
  // dezelfde stukken per id
  artById: undefined,
  // volgnummer van de kopij op de server: zijn er nieuwe stukken?
  kopijSeq: 0,
  // artikel-id -> tot wanneer "nieuw" gemarkeerd
  vers: {},
  // tekst van een stuk zoals hij was toen je begon, als de server nog geen eigen versie had
  tekstBasis: {},
  // woorden per regel, bijgesteld na elke opmaak (voor schattingen vóór de opmaak)
  WPL: 3.6,
  // ── Selectie: wat er gekozen is (zet het met kies() in planner.js)
  // index van de pagina die open staat
  cur: 0,
  // id van het gekozen blok op die pagina, of null
  sel: null,
  // id van het gekozen stuk als er geen blok gekozen is (kopijlijst, of het stuk staat niet op deze pagina)
  selArt: null,
  // id van de gekozen streamer in het gekozen blok
  selStreamer: null,
  // id van het blok waarvan het feitenblok gekozen is
  selFeiten: null,
  // blok waarvan het fotopaneel open staat
  fotoBrowserBlok: null,
  // tabblad van het fotopaneel: "artikel" of "andere"
  fotoBrowserTab: "artikel",
  // blok waar een doorloop naar een andere pagina vandaan komt
  vervolgBronId: null,
  // ── Bewerken op de pagina: uitsnede, fotomaat, laatste klik
  // de uitsnede (foto binnen het kader) die nu open staat, of null
  uitsnede: null,
  uitsnedeDoel: {},
  uitsnedeAanvraag: 0,
  fotoDoel: {},
  fotoMaatDoel: {},
  fotoDrops: {}, // optimistische foto + wit masker tot de nieuwe paginarenders zichtbaar zijn
  laatsteMaatKlik: null,
  laatsteKlik: null,
  // muisknop ingedrukt: binnenkomende wijzigingen wachten even, niets verspringt onder de muis
  aanwijzerOmlaag: false,
  // idem, bij een knop
  knopIn: false,
  // iets op de pagina ingedrukt (slepen of klikken): drawPage wacht tot het loslaten, en tekent dan alsnog
  sleeptOpPagina: false,
  paginaTekenenUitgesteld: false,
  // ── Weergave: raster en schaal, panelen, lens, editor
  // raster van de open pagina (uit het InDesign-profiel)
  G: undefined,
  // schaal: schermpixels per punt
  S: undefined,
  // paginaweergave: "opmaak", "structuur" of "preview"
  viewMode: undefined, // (planner.js)
  // spread of losse pagina: "spread" (standaard, uit VOORKEUR.paginaweergave) of "pagina"
  paginaweergave: "spread",
  canvasSchaal: "passend",
  // De spreadkeuze blijft behouden; de schaalmodus bepaalt hoe hij binnen het canvas past.
  spreadPast: true,
  // id van de indeling die nu als schim over de pagina ligt (zweven in de keuzestrook), of null
  indelingSchim: null,
  // indrukken op de buurpagina is doorgegeven aan de pagina (kiezen, slepen, trekken): de klik daarna opent niets meer
  buurDoorgegeven: false,
  // per pagina-id: met welke pagina's ze bij haar laatste geslaagde opmaak via doorloop samenhing (opmaakGroep)
  vorigeSamenhang: {},
  // tabblad van het blokkenpalet: "geo" of "content"
  paletteTab: undefined, // (planner.js)
  paletteScroll: { geo: 0, content: 0 },
  geoKeuze: "geo-vrij",
  geoTool: "select",
  filter: "alle",
  previewLens: false,
  lensPoint: null,
  // opmaak van de actieve pagina onder de lens (de buurpagina brengt haar eigen beeld mee, lensVellen)
  lensSrc: null,
  lensHideTimer: null,
  lensHidden: false,
  // laatste muispositie boven de pagina (schermcoördinaten), om bij scrollen bij te werken
  lensMuis: null,
  kopijLens: null,
  // prullenbak voor kopij (21 oktober 2026): de weggegooide stukken (van de server), de gekozen kaarten in de kopijlijst
  // (⌘/Ctrl- of Shift-klik), het anker voor Shift-klik, en of de prullenbak onder de kopij is uitgeklapt
  prullenbak: [],
  kopijSelectie: new Set(),
  kopijAnker: null,
  prullenbakOpen: false,
  prullenbakLegen: [], // de stukken die in de bevestigingsvraag stonden
  prullenbakFotos: [], // foto's in de prullenbak (23 oktober 2026): {artikel, bestand, foto, kop, weggegooid}
  prullenbakLegenFotos: [], // de foto's die in de bevestigingsvraag stonden
  kopijLensOpen: null,
  kopijLensSluit: null,
  kopijLensSleept: false,
  // uit VOORKEUR.editorBreedte, bij het starten
  editorVoorkeur: null,
  // welk paneel de editor nu toont (blok|stuk|voorstel|paneel), om niet onnodig opnieuw op te bouwen
  detailSleutel: null,
  // de editor opnieuw tekenen is uitgesteld omdat er getypt wordt
  detailUitgesteld: false,
  // de editor is net opnieuw opgebouwd
  detailNieuw: true,
  stijlData: null,
  stijlTab: null,
  stijlGewijzigd: false,
  // melding terwijl een pagina naar of van de vormgever gaat
  vgBezig: "",
  // een langer werk dat loopt (editie voorstellen, PDF), met voortgang; of null
  werk: null,
  werk_timer: null,
  statusKlaarTimer: null,
  // ── Opmaak: rapporten, afbeeldingen, wat er loopt en gemeten is
  // opmaakrapport van InDesign per pagina-id
  reports: {},
  // pagina-afbeelding (JPG) per pagina-id (ook de laatste opmaak van de server, T.D.snapshots)
  previews: {},
  // volgnummer van de laatste opmaakaanvraag: oudere antwoorden tellen niet
  renderSeq: 0,
  // geplande opmaak (planRender)
  renderTimer: null,
  // typwerk vastleggen na een typpauze (typPauze)
  typTimer: null,
  renderReden: "",
  // de opmaak die nu loopt (pagina's, begin, verwachte duur, momentopname), of null
  renderState: null,
  renderRun: 0,
  // vingerafdruk per blok van wat er het laatst is opgemaakt
  renderedSig: {},
  // korte melding per blok na een opmaak (wat er veranderde)
  flashes: {},
  // blokken die net zijn weggehaald: het wiswaas blijft tot de opmaak klaar is
  wissen: [],
  kopVakken: {},
  // laatst gemeten fotopositie per blok (het rapport vervalt bij een wijziging)
  fotoVakken: {},
  kolomCache: {},
  streamerMaten: {},
  // blok-id -> { t: moment van kiezen }
  fotoVoorlopig: {},
  // ── AI-voorstellen en beleid
  // AI-beleid van de server: welke functies aan staan
  aiPolicy: null,
  // copyfitregels van deze titel
  copyfitPolicy: null,
  // het AI-voorstel dat nu in de editor open staat
  voorstel: null,
  // { pi, ronde, busy, ctl, items: [{ b, a, soort, regels, basis, data, status, fout }], naMeting }
  pagVoorstel: null,
  // AI-voorstellen per stuk (inkorten, koppen), op de achtergrond gemaakt
  aiVoorstellen: {},
  aiVoorstelRij: [],
  aiVoorstelBezig: false,
  aiVoorstelTimer: null,
  aiVoorstelToch: new Set(),
  // artikel-id → { sleutel, citaten, bezig, fout }
  streamerAI: {},
  // ── Opslaan, ongedaan maken en samenwerken
  // er is eigen werk dat nog niet is opgeslagen
  dirty: false,
  // geplande automatische opslag
  autoTimer: null,
  // een opslag is onderweg
  opslaanBezig: false,
  // alleen voor de browsertests: eigen werk bewust onopgeslagen houden (proef/browser/samenwerken.mjs)
  autoOpslaanUit: false,
  saveTimer: null,
  // stuk waarvan de editor wijzigingen heeft die nog niet in ed staan (commitEditor volgt)
  editorVuil: null,
  // opslaan en binnenhalen lopen na elkaar (opRij), nooit door elkaar heen
  syncRij: undefined, // (planner.js)
  // onderdelen die bij de laatste opslag zijn samengevoegd met het werk van een ander
  samengevoegd: [],
  // onderdelen die dit tabblad zelf net stuurde (unit → tijdstip): niet nog eens opmaken als de server ze meldt
  zelfGemeld: new Map(),
  // stappen om ongedaan te maken
  terug: [],
  // stappen om opnieuw te doen
  opnieuw: [],
  // de onderdelen bij de laatste stap, om een nieuwe stap te herkennen
  vorigeEenheden: null,
  fotoMetaUndoTimer: null,
  // wie er nog meer in de planner werkt, en waar
  anderen: [],
  gemeld: 0,
  // ── Sessie en voorkeuren
  // proefstand (?proef in de adresregel): niets opslaan
  PROEF: undefined, // (planner.js)
  // alleen kijken: profiel zonder bewerkrechten (bijvoorbeeld de vormgever)
  ALLEEN_KIJKEN: false,
  // naam van de ingelogde gebruiker
  WIE: "",
  // profiel van de ingelogde gebruiker
  ROL: "",
  // het account (login, naam, rechten)
  ACCOUNT: null,
  // de rechten uit het profiel
  RECHTEN: [],
  // er is mail ingesteld (Beheer → Mail): schrijflinks kunnen per mail naar de auteur
  MAIL: false,
  // de regels om over rechten te beslissen (lube/rechten.py, via /api/sessie); de beslissing zelf: js/rechten.js
  RECHTENREGELS: null,
  KRANT_KEUZE: false,
  // voorkeuren van de gebruiker (editorbreedte, lettertype, zoom), bewaard op de server
  VOORKEUR: {},
  voorkeurUit: {},
  voorkeurTimer: 0,
  plannerVersie: null,
  versieGemeld: false,
  serverGemeld: false,
  // ── Aanlevering en plug-ins
  aanleveringGemeld: new Set(),
  // geladen editor-modules van plug-ins (editor.js), per id en versie
  pluginModules: {},
};
