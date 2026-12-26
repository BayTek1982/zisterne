// Tropfen von der Decke: eine gemeinsame Liste für das Bild (Ringe in wasser.js) und den Ton (ton.js), damit jeder nahe Ring auch zu hören ist.
// Je Kachel von 5 m fällt in festem Takt ein Tropfen, jedes Mal an eine andere Stelle und verschieden stark.
import { zufall } from './masse.js';
export const KACHEL = 5, TAFEL = 64, TAKT = [9, 18];   // Takt je Kachel: 9 bis 27 s
export const tafel = (() => { const z = zufall(77), t = new Float32Array(TAFEL * TAFEL * 4); for (let i = 0; i < t.length; i++) t[i] = z(); return t; })();
const fach = (a, b, k) => tafel[((b % TAFEL) * TAFEL + a % TAFEL) * 4 + k];
// Die gleiche Rechnung steht als Grafikprogramm in wasser.js
export function kachel(cx, cz, zeit) {
  const a = cx + 32, b = cz + 32, dauer = TAKT[0] + TAKT[1] * fach(a, b, 0), takt = zeit / dauer + fach(a, b, 3), nr = Math.floor(takt), u = nr * 7 + a, v = nr * 3 + b;
  return { nr, alter: (takt - nr) * dauer, x: (cx + 0.25 + fach(u, v, 1) * 0.5) * KACHEL, z: (cz + 0.25 + fach(u, v, 2) * 0.5) * KACHEL, stark: fach(u, v, 0) };
}
// Alle Tropfen, die zwischen vorher und zeit in der Nähe aufgeschlagen sind
export function gefallen(vorher, zeit, x, z, weit) {
  const l = []; if (zeit <= vorher) return l;
  for (let cx = Math.floor((x - weit) / KACHEL); cx <= Math.floor((x + weit) / KACHEL); cx++) for (let cz = Math.floor((z - weit) / KACHEL); cz <= Math.floor((z + weit) / KACHEL); cz++) {
    const k = kachel(cx, cz, zeit); if (k.nr !== kachel(cx, cz, vorher).nr && Math.hypot(k.x - x, k.z - z) <= weit) l.push(k);
  } return l;
}
