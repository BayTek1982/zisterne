// Lampen und Lichtgitter: dieselben Zahlen für Bild (stoffe.js) und Blender (werkzeug/licht_*).
// Jede Säule hat zwei Lampen im Wasser und zwei auf dem Kapitell, schräg gegenüber. Achse = Richtung des Lichtkegels (für die Lampe auf der Plus-Seite).
const n = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
export const LAMPEN = {
  unten: { ab: 0.95, y: 0.33, achse: n(-0.3, 1, -0.3), rand: 0.2, voll: 0.9 },    // rand/voll: Kosinus, ab dem der Kegel beginnt und ganz hell ist
  oben: { ab: 0.72, y: 6.62, achse: n(0.35, 1, 0.35), rand: 0.12, voll: 0.85 },
};
// Die Medusa-Blöcke sind breiter als die Sockel: dort stehen die Wasserlampen weiter außen, dazu strahlen Strahler an den Zugstangen Köpfe und Becken von oben an (Tekins Fotos 2024)
export const MEDUSA_LICHT = { ab: 1.42, radius: 0.85, bis: 1.3 };
// Strahler über dem Becken: Ort (an einer Zugstange), Ziel, Stärke; Orte und Stärken nach Augenmaß (N)
export const STRAHLER = [
  { ort: [-7.2, 6.78, -67.7], ziel: [-7.2, 0.8, -65.2], k: 1 }, { ort: [-7.2, 6.78, -62.2], ziel: [-7.2, 0.9, -64.6], k: 0.4 },
  { ort: [-15.1, 6.85, -64.8], ziel: [-12.3, 0.8, -64.8], k: 1 }, { ort: [-12, 6.78, -62.2], ziel: [-12, 0.9, -64.6], k: 0.4 },
].map(s => ({ ...s, achse: n(...s.ziel.map((v, i) => v - s.ort[i])) }));
export const LED_Y = 0.1;   // Lichtleiste am Steg, Höhe über dem Boden (PDF S. 131: auf Höhe der Fußleiste, 4000 K, 15 Lux)
export const WEICH = 0.02, SCHATTEN_R = 0.35;            // gegen Unendlich direkt an der Lampe; Radius der Säule für den Schatten
export const GITTER = { zahl: [20, 48, 20], unten: 0.04, oben: 9.65 };   // ein Feld, Säule in der Mitte, x und z wiederholen sich
export const FENSTER = [3.0, 4.8];                       // direkte Lampen werden bis zur Nachbarsäule ausgeblendet; der Rest steckt im Gitter
// Rückstrahlung für die Lichtrechnung (mittlere Farben aus stoffe.js)
export const FARBEN = { gewoelbe: [0.35, 0.228, 0.167], gurt: [0.325, 0.212, 0.155], ziegel: [0.318, 0.208, 0.151], marmor: [0.58, 0.51, 0.43], saeule: [0.58, 0.51, 0.43], saeulerau: [0.47, 0.42, 0.355], kapitell: [0.48, 0.41, 0.345], traene: [0.36, 0.36, 0.23], boden: [0.14, 0.085, 0.05] };
// Ganze Halle: grobes Gitter mit der Abweichung vom wiederholten Feld (Wände, Ecken, Treppe, Steg). Punkte in den Feldmitten, im Randfeld und kurz vor der Wand.
export const FARBEN_HALLE = { ...FARBEN, wand: [0.40, 0.30, 0.23], bruchstein: [0.34, 0.30, 0.245], mauer: [0.33, 0.21, 0.15], stufe: [0.55, 0.5, 0.43], rost: [0.15, 0.145, 0.14], stahl: [0.07, 0.07, 0.075], tuer: [0.16, 0.12, 0.09], medusa: [0.5, 0.45, 0.36] };
export const RAND = { mitten: [5, 13], feld: 4.5, wand: 1.95, y: [0.9, 9.2, 10] };   // mitten: Feldmitten je Hälfte; dann 4,50 m weiter das Randfeld, dann 1,95 m weiter die Wand
export const randPunkte = (n, abstand) => { const h = [...Array.from({ length: n + 1 }, (_, i) => i * abstand), n * abstand + RAND.feld, n * abstand + RAND.feld + RAND.wand]; return [...h.slice(1).reverse().map(v => -v), ...h]; };
