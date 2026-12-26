// Kapitelle: macht aus dem gespeicherten Viertel (kapitellform.js) die ganze Form
import * as THREE from 'three';
import { FORMEN } from './kapitellform.js';

export function kapitellForm(name) {
  const { spalten: S, zeilen: Z, daten } = FORMEN[name], roh = atob(daten), b = new Uint8Array(roh.length); for (let i = 0; i < b.length; i++) b[i] = roh.charCodeAt(i);
  const d = new Int16Array(b.buffer), p = [], n = [], uv = [], ix = [];
  for (let q = 0; q < 4; q++) {
    const o = p.length / 3, dreh = (x, z) => { for (let i = 0; i < q; i++) [x, z] = [-z, x]; return [x, z]; };
    for (let k = 0; k < S * Z; k++) { const [x, y, z, a, c, e, u, v] = d.subarray(k * 8, k * 8 + 8), P = dreh(x / 20000, z / 20000), N = dreh(a / 32000, e / 32000); p.push(P[0], y / 20000, P[1]); n.push(N[0], c / 32000, N[1]); uv.push(q + u / 32000, v / 32000); }
    for (let j = 0; j < Z - 1; j++) for (let i = 0; i < S - 1; i++) { const k = o + j * S + i; ix.push(k, k + S, k + 1, k + 1, k + S, k + S + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
export const KAPITELL = ['korinthisch', 'halbfertig', 'schlicht', 'kragen'].map(name => ({ name, hoehe: FORMEN[name].hoehe }));
