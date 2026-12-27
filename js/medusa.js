// Die zwei Medusa-Köpfe: echte Scans von Tavernier Amaury (CC BY-NC-SA 4.0, siehe modelle/LIZENZ.txt), aufbereitet mit werkzeug/medusa.bat
import * as THREE from 'three';
import { M, saeuleX, saeuleZ } from './masse.js';

export function medusaForm(puffer) {   // Datei: Zahl der Punkte und Ecken, dann Ort, Richtung, Bildstelle, Dreiecke
  const [n, k] = new Uint32Array(puffer, 0, 2), g = new THREE.BufferGeometry(); let o = 8; const nimm = (Art, zahl) => { const a = new Art(puffer, o, zahl); o += zahl * 4; return a; };
  g.setAttribute('position', new THREE.BufferAttribute(nimm(Float32Array, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nimm(Float32Array, n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(nimm(Float32Array, n * 2), 2)); g.setIndex(new THREE.BufferAttribute(nimm(Uint32Array, k), 1)); return g;
}
export async function medusaLaden() {
  return Promise.all(M.medusa.map(async m => { const a = await fetch(`modelle/medusa-${m.datei}.bin`); if (!a.ok) throw new Error('Medusa fehlt: ' + m.datei + '. Bitte werkzeug/medusa.bat starten.'); return medusaForm(await a.arrayBuffer()); }));
}
export const medusaNetze = (formen, materialien) => M.medusa.map((m, i) => { const n = new THREE.Mesh(formen[i], materialien['medusa-' + m.datei]); n.name = 'medusa-' + m.datei; n.position.set(saeuleX(m.i), 0, saeuleZ(m.j)); n.rotation.y = m.dreh; return n; });
