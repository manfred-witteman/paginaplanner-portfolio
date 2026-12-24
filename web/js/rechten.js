// Wie mag wat, en waarop: dezelfde beslissing als lube/rechten.py op de server (11 oktober 2026; HANDOVER "Rechten op één
// plek"). De planner biedt hiermee niets aan wat de server toch weigert; de server beslist. De regels zelf (welke rechten
// bewerkrechten zijn, wat een eigenaar vraagt, de uitleg) komen van de server, bij /api/sessie (T.RECHTENREGELS).
// Geef altijd mee waarop het recht geldt (een stuk en zijn eigenaar, een pagina), ook als dat nu niet uitmaakt: komen er
// bij een pilot rechten per titel of katern, of een werkstatus, dan verandert dit bestand en niet elke plek in de planner.
import { T } from "./toestand.js";

const regels = () => T.RECHTENREGELS || { bewerkrechten: [], eigenaarNodig: [], uitleg: {} };

// Dezelfde naam, ongeacht hoofdletters en accenten ("José" is "jose"); ook voor de rest van de planner.
export const zelfdeNaam = (a, b) => !!a && !!b && String(a).localeCompare(String(b), "nl", { sensitivity: "base" }) === 0;
// Dezelfde persoon: per account als beide er een hebben (ook na een andere naam), anders op naam (een externe auteur).
// Zoals zelfde_persoon in lube/rechten.py (A4, 12 oktober 2026).
export const zelfdePersoon = (naamA, idA, naamB, idB) => (idA != null && idB != null ? idA === idB : zelfdeNaam(naamA, naamB));
// Ben ik dit? Bijvoorbeeld de eigenaar van een stuk: naam en account uit T.ed.toewijzingen (aan, aanId).
export const benIk = (naam, id) => zelfdePersoon(naam, id, T.WIE, T.ACCOUNT ? T.ACCOUNT.id : null);

// null als het mag; anders { reden, en recht (het profiel mist het) of door (wie het stuk heeft) }.
// waarop: bijvoorbeeld { stuk: id, eigenaar: naam, eigenaarId: account } of { pagina: index }.
export function weigering(recht, waarop) {
  const r = regels(), w = waarop || {};
  if (!T.RECHTEN.includes(recht)) return { reden: r.uitleg[recht] || `je profiel mag dit niet (${recht})`, recht };
  if (r.eigenaarNodig.includes(recht) && w.stuk && w.eigenaar && !benIk(w.eigenaar, w.eigenaarId)) return { reden: `toegewezen aan ${w.eigenaar}`, door: w.eigenaar };
  return null;
}
export const mag = (recht, waarop) => !weigering(recht, waarop);
// Mag iets in de planner veranderen (anders: alleen kijken, zoals de vormgever).
export const magBewerken = () => regels().bewerkrechten.some((r) => T.RECHTEN.includes(r));
// Mag in de beheerconsole (een van de beheerrechten).
export const magBeheren = () => T.RECHTEN.some((r) => r.startsWith("beheer."));
