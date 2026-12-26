// Fallende Tropfen: dieselbe Liste wie Ringe und Ton (tropfen.js). Ein Tropfen löst sich so rechtzeitig, dass er genau beim Ring unten ankommt.
import * as THREE from 'three';
import { kachel, KACHEL } from './tropfen.js';
import { worauf } from './ton.js';
import { M, deckenhoehe } from './masse.js';
const ZAHL = 24, G = 9.81;
export function fallende(zeit, x, z, weit = 14) {   // alle Tropfen in der Luft: Ort und Tempo
  const l = [];
  for (let cx = Math.floor((x - weit) / KACHEL); cx <= Math.floor((x + weit) / KACHEL); cx++) for (let cz = Math.floor((z - weit) / KACHEL); cz <= Math.floor((z + weit) / KACHEL); cz++) {
    const k = kachel(cx, cz, zeit + 1.4); if (k.alter > 1.4 || k.nr === kachel(cx, cz, zeit).nr) continue; const grund = worauf(k.x, k.z); if (!grund) continue;
    const rest = 1.4 - k.alter, unten = M.wasser, h = deckenhoehe(k.x, k.z) - unten, s = Math.sqrt(2 * h / G) - rest; if (s < 0) continue; const y = unten + h - G / 2 * s * s; if (grund !== 'wasser' && y < M.steg.y + 0.3) continue; l.push({ x: k.x, y, z: k.z, tempo: G * s, rest });
  } return l;
}
export function fallenAnlegen(szene) {
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0022, 0.0034, 1, 5), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0.75, 0.6, 0.42), transparent: true, opacity: 0.6 }), ZAHL), q = new THREE.Matrix4(); m.name = 'tropfen'; m.frustumCulled = false; m.count = 1; m.setMatrixAt(0, q.makeTranslation(0, -5, 0)); szene.add(m);
  return (zeit, x, z) => { const l = fallende(zeit, x, z); m.count = Math.max(1, Math.min(ZAHL, l.length)); for (let i = 0; i < m.count; i++) { const k = l[i]; if (k) q.makeScale(1, Math.max(0.012, k.tempo / 60), 1).setPosition(k.x, k.y, k.z); else q.makeTranslation(0, -5, 0); m.setMatrixAt(i, q); } m.instanceMatrix.needsUpdate = true; };   // so lang, wie er in einem Bild fällt
}
