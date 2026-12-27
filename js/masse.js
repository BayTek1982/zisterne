// Alle Maße der Zisterne in Metern. Bild, Berührung und Prüfskript rechnen mit denselben Zahlen.
// x: quer (negativ = Südwest), y: hoch (0 = Ziegelboden), z: längs (positiv = Südost mit Treppe, negativ = Nordwest)
// B = belegt (Quelle in STAND.md), G = am Grundriss gemessen, N = nachempfunden (nach Fotos geschätzt)
export const M = {
  abstand: 4.8,                              // B/G
  quer: 12, laengs: 28,                      // B: 336 Säulen
  rand: 4.2,                                 // G: letzte Säule bis Wand
  ecke: 3,                                   // G: Abschrägung der Ecken
  wandDicke: 4,                              // B
  saeule: { hoehe: 6.5, unten: 0.375, oben: 0.345, sockelA: 1.45, sockelB: 1.2 },   // Höhe folgt aus Bogen und Kämpfer; Dicke im Mittel 0,72 m B (PDF)
  kaempfer: 6.85,                            // Bogenanfang; Scheitel der Bögen 8,80 m B (PDF)
  gurt: { radius: 1.95, halb: 0.4, dicke: 0.35 },   // N, Rundbogen B (Foto)
  kappe: { radius: 2.1, stich: 0.65 },       // Scheitel 9,60 m B (PDF)
  stange: { y: 6.97, r: 0.018, platte: 0.15 },      // rund 7 m am Laserscan im PDF gemessen
  pfeiler: { halb: 0.85, sockel: 0.55 },     // ummauerte Säulen: Platz B (PDF), Breite N (Foto: gut ein Drittel des Abstands)
  wasser: 0.3,                               // N
  steg: { y: 0.65, dicke: 0.05, gelaender: 1.02 },   // N, nah am Wasser und aus Stahl B
  treppe: { oben: -23, unten: -14.26, z0: 67, stufen: 26, tritt: 0.29, steigung: 0.165, podest: 1.2, absatz: -25,
    gang: { x0: -24.8, x1: -23.2, stufen: 26, tritt: 0.3 } },   // zusammen 52 Stufen B, Aufteilung N
  medusa: [{ i: 4, j: 0, art: 'seitlich', datei: 'seitlich', schaft: 2.6, dreh: Math.PI }, { i: 3, j: 0, art: 'kopfüber', datei: 'kopfueber', schaft: 2.64, dreh: -Math.PI / 2 }], medusaBlock: { b: 2.3 },   // echte Scans; Größe aus der Säulendicke gerechnet, Platz: Nordwest-Ecke B, zwei Nachbarsäulen B (PDF S. 132); Blickrichtungen B (Tekins Fotos 2024): seitlich zur Rückwand, kopfüber in Verlängerung der Reihe; genaue Säulen aus Fotos und Kapitellplan geschlossen: über dem Kopf kopfüber sitzt ein verziertes Kapitell, zwei schlichte Säulen vor der Trennmauer
  traene: { i: 6, j: 13 },                   // Tränensäule: „ungefähr in der Mitte“ (Reiseführer), genaue Säule N; Muster B (PDF S. 61)
  start: { x: 0, z: 67, gier: 0, nick: 0.03 },
  auge: 1.7, augeGeduckt: 1.0, radius: 0.3,
};
export const saeuleX = i => (i - (M.quer - 1) / 2) * M.abstand, saeuleZ = j => (j - (M.laengs - 1) / 2) * M.abstand;
export const WAND_X = saeuleX(M.quer - 1) + M.rand, WAND_Z = saeuleZ(M.laengs - 1) + M.rand;
const T = M.treppe;
export const ABSATZ_Y = M.steg.y + T.stufen * T.steigung, GANG_ENDE = WAND_Z + T.gang.stufen * T.gang.tritt, OBEN_Y = ABSATZ_Y + T.gang.stufen * T.steigung;
const w = 1.2, L1 = -9.6, L2 = 4.8;   // halbe Stegbreite, Mitten der beiden Längsstege (N)

export const BLICK_Z = -63;                   // Kante des Stegs an den Medusa-Köpfen
export const BECKEN = { x0: -14.25, x1: -5.2, z0: -66.75, z1: BLICK_Z }, RUNDGANG = { x0: -16.0, x1: -3.25, z0: -68.65 };   // Wasserbecken mit beiden Köpfen; der Steg führt ganz herum, innen nur eine Stahlkante (B: Tekins Fotos 2024; Breiten N)

// Begehbare Flächen; was sich berührt, gehört zusammen
export const FLAECHEN = [
  { name: 'Steg', x0: T.unten, x1: L2 + w, z0: 65.8, z1: 68.2 },
  { name: 'Steg', x0: T.unten, x1: L1 + w, z0: 65.8, z1: WAND_Z },
  { name: 'Steg', x0: L1 - w, x1: L1 + w, z0: -20.4, z1: 68.2 },   // endet vor der Trennmauer
  { name: 'Steg', x0: L2 - w, x1: L2 + w, z0: BLICK_Z, z1: 68.2 },
  { name: 'Steg', x0: L1 - w, x1: L2 + w, z0: 19.2 - w, z1: 19.2 + w },
  { name: 'Steg', x0: L1 - w, x1: L2 + w, z0: -20.4, z1: -18 },
  { name: 'Steg', x0: RUNDGANG.x0, x1: L2 + w, z0: BLICK_Z, z1: -60.9 },
  { name: 'Steg', x0: RUNDGANG.x0, x1: BECKEN.x0, z0: RUNDGANG.z0, z1: -60.9 },
  { name: 'Steg', x0: BECKEN.x1, x1: RUNDGANG.x1, z0: RUNDGANG.z0, z1: -60.9 },
  { name: 'Steg', x0: RUNDGANG.x0, x1: RUNDGANG.x1, z0: RUNDGANG.z0, z1: BECKEN.z0 },
  { name: 'Treppe', x0: T.absatz, x1: T.unten, z0: T.z0, z1: WAND_Z },
  { name: 'Gang', x0: T.gang.x0, x1: T.gang.x1, z0: WAND_Z, z1: GANG_ENDE },
];
// Abstand zum Rand des Stegs von oben gesehen (innen negativ): Stegteile als [xMitte, xHalb, zMitte, zHalb], für den Schatten in stoffe.js
export const STEG_TEILE = FLAECHEN.filter(f => f.name === 'Steg').map(f => [(f.x0 + f.x1) / 2, (f.x1 - f.x0) / 2, (f.z0 + f.z1) / 2, (f.z1 - f.z0) / 2]);
export const aufFlaeche = (x, z, e = 1e-6) => FLAECHEN.some(f => x >= f.x0 - e && x <= f.x1 + e && z >= f.z0 - e && z <= f.z1 + e);

// Gehhöhe; Treppen sind zum Laufen eine Schräge über den Stufenkanten
const lauf = T.stufen / 2 * T.tritt;
export function bodenhoehe(x, z) {
  if (z > WAND_Z && x < T.unten) return ABSATZ_Y + Math.min(1, (z - WAND_Z) / (GANG_ENDE - WAND_Z)) * (OBEN_Y - ABSATZ_Y);
  if (x < T.unten && z >= T.z0 - 0.5) {
    const s = Math.min(T.unten - x, T.unten - T.oben), h = T.steigung / T.tritt;
    return M.steg.y + (s <= lauf ? s : s <= lauf + T.podest ? lauf : s - T.podest) * h;
  }
  return M.steg.y;
}

// Umriss aller begehbaren Flächen als waagrechte und senkrechte Strecken: daran steht das Geländer
export const UMRISS = (() => {
  const xs = [...new Set(FLAECHEN.flatMap(f => [f.x0, f.x1]))].sort((a, b) => a - b), zs = [...new Set(FLAECHEN.flatMap(f => [f.z0, f.z1]))].sort((a, b) => a - b);
  const drin = (a, b) => a >= 0 && b >= 0 && a < xs.length - 1 && b < zs.length - 1 && aufFlaeche((xs[a] + xs[a + 1]) / 2, (zs[b] + zs[b + 1]) / 2), l = [];
  const art = (x, z) => z > WAND_Z - 0.01 ? (z > GANG_ENDE - 0.01 ? 'Tür' : 'Wand') : z < RUNDGANG.z0 + 0.01 || x > BECKEN.x0 - 0.01 && x < BECKEN.x1 + 0.01 && z > BECKEN.z0 - 0.01 && z < BECKEN.z1 + 0.01 ? 'Kante' : 'Geländer';   // Kante: Stahlrand ohne Geländer
  for (let a = 0; a < xs.length; a++) for (let b = 0, von = null, seite = 0; b < zs.length; b++) {   // Kanten längs z
    const l0 = drin(a - 1, b), r0 = drin(a, b), s = l0 === r0 ? 0 : r0 ? 1 : -1;
    if (von !== null && (s !== seite || zs[b] === WAND_Z)) { l.push({ x0: xs[a], x1: xs[a], z0: von, z1: zs[b], nx: seite, nz: 0, art: art(xs[a], (von + zs[b]) / 2) }); von = null; }
    if (s && von === null) { von = zs[b]; seite = s; }
  }
  for (let b = 0; b < zs.length; b++) for (let a = 0, von = null, seite = 0; a < xs.length; a++) {   // Kanten längs x
    const u0 = drin(a, b - 1), o0 = drin(a, b), s = u0 === o0 ? 0 : o0 ? 1 : -1;
    if (von !== null && (s !== seite || xs[a] === T.unten)) { l.push({ x0: von, x1: xs[a], z0: zs[b], z1: zs[b], nx: 0, nz: seite, art: art((von + xs[a]) / 2, zs[b]) }); von = null; }
    if (s && von === null) { von = xs[a]; seite = s; }
  }
  return l;
})();

// Welche Säule was ist, abgelesen vom Plan im PDF (S. 155, Şekil 4.101). Zeile = quer (A bis L, Südwest nach Nordost), Zeichen = längs (1 bis 28, von der Treppe an).
// k = verziertes Kapitell, s = schlichtes, p = im 18. Jh. mit Ziegeln und Steinbändern ummauert, b = mit Beton ummantelt, . = heute hinter der Trennmauer (nicht gebaut)
export const KARTE = ['kskkkskkskkssskksk.........k', 'kkkkskkskkskkksssk.........s', 'kskkkskkskkssksskk........ss', 'skskkkskkkkkksskks........sk', 'kskkkskskkskkkkksssk.....kks', 'kskkskskskkkksskkksks..kkssk', 'kkkskskskskskkksksskskssskkk', 'kskskskkbbkkkkskskkssksssksk', 'ssssssssbsssssssssssssssssss', 'ssssssspppssssssssssssssssss', 'ssssssspppsbbsssssssssssssss', 'ssssssspppsbbbssssssssssssss'];
export const karte = (i, j) => KARTE[i][M.laengs - 1 - j], istPfeiler = (i, j) => karte(i, j) === 'p';
// Trennmauer aus der Zeit Abdülhamids II.: schließt 41 Säulen ab (rund 1030 m² B). Verlauf vom selben Plan abgelesen, von der Südwestwand herum und zurück; reicht bis in die Bögen (B, PDF S. 144)
export const TRENNMAUER = [[-WAND_X, -21.1], [-21.6, -21.05], [-11.5, -21.05], [-10.9, -21.5], [-8.7, -25.7], [-6.6, -29.8], [-4.4, -32.7], [-1.6, -35.1], [-1.6, -41.3], [-2.9, -43.3], [-4.75, -47.7], [-6.6, -51.6], [-9.2, -54.7], [-11.7, -57], [-16.8, -58.95], [-21.6, -60.6], [-WAND_X, -62]];
export const istVerdeckt = (i, j) => karte(i, j) === '.';
export const hinterMauer = (x, z) => { let d = false; for (let a = 0, b = TRENNMAUER.length - 1; a < TRENNMAUER.length; b = a++) { const [xa, za] = TRENNMAUER[a], [xb, zb] = TRENNMAUER[b]; if ((za > z) !== (zb > z) && x < (xb - xa) * (z - za) / (zb - za) + xa) d = !d; } return d; };
export const istMedusa = (i, j) => M.medusa.find(m => m.i === i && m.j === j);
export const istTraene = (i, j) => M.traene.i === i && M.traene.j === j;
export function hindernisse() {   // zusätzlich zum Umriss
  const l = [];
  for (let i = 0; i < M.quer; i++) for (let j = 0; j < M.laengs; j++) {
    if (istVerdeckt(i, j)) continue;
    const m = istMedusa(i, j), h = istPfeiler(i, j) ? M.pfeiler.halb + 0.03 : (m ? M.medusaBlock.b : M.saeule.sockelA) / 2, x = saeuleX(i), z = saeuleZ(j);
    l.push({ name: m ? 'Medusa' : istPfeiler(i, j) ? 'Pfeiler' : 'Säule', x0: x - h, x1: x + h, z0: z - h, z1: z + h });
  }
  return l;
}

// Unterkante des Gewölbes; Gurtbögen eingerechnet
export function deckenhoehe(x, z) {
  const teil = (v, letzte) => {   // Abstand zur Mitte des Felds, auf 4,80 m Feldbreite umgerechnet
    const a = M.abstand; if (Math.abs(v) >= letzte) return (Math.abs(v) - letzte) / M.rand * a - a / 2;
    const q = (v + letzte) / a; return (q - Math.floor(q)) * a - a / 2;
  };
  const u = teil(x, saeuleX(M.quer - 1)), v = teil(z, saeuleZ(M.laengs - 1)), i = M.abstand / 2 - M.gurt.halb, bogen = (r, q) => Math.sqrt(Math.max(0, r * r - q * q));
  if (Math.abs(v) > i && Math.abs(u) > i) return M.kaempfer;
  if (Math.abs(v) > i) return M.kaempfer + bogen(M.gurt.radius, u); if (Math.abs(u) > i) return M.kaempfer + bogen(M.gurt.radius, v);
  return M.kaempfer + bogen(M.kappe.radius, Math.min(Math.abs(u), Math.abs(v))) + M.kappe.stich * (1 - (u / i) ** 2) * (1 - (v / i) ** 2);
}

export function zufall(saat) {
  let a = saat >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
