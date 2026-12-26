// Baukasten: feste Teile werden je Material zusammengefügt, wiederholte Teile kommen als Instanzen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const oben = new THREE.Vector3(0, 1, 0);
export const lage = (x, y, z, dreh = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(oben, dreh), new THREE.Vector3(sx, sy, sz));
const uvMeter = g => {   // Oberflächen-Koordinaten in Metern, nach der Richtung der Fläche
  const p = g.attributes.position, n = g.attributes.normal, t = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); if (b >= a && b >= c) { t[i * 2] = p.getX(i); t[i * 2 + 1] = -p.getZ(i); } else { t[i * 2] = a > c ? -p.getZ(i) : p.getX(i); t[i * 2 + 1] = p.getY(i); } }
  g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); return g;
};
export const uvFlach = g => {   // wie uvMeter, aber je Dreieck eine Richtung: keine verschmierten Kanten
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, t = new Float32Array(p.count * 2), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C); const a = Math.abs(B.x), b = Math.abs(B.y), c = Math.abs(B.z); for (let k = i; k < i + 3; k++) { t[k * 2] = b > a * 1.2 && b > c * 1.2 ? p.getX(k) : a > c ? -p.getZ(k) : p.getX(k); t[k * 2 + 1] = b > a * 1.2 && b > c * 1.2 ? -p.getZ(k) : p.getY(k); } }
  g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); return g;
};
const rein = g => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; };
export const verbinden = liste => { const g = mergeGeometries(liste.map(rein), false); if (!g) throw new Error('Zusammenfügen misslungen'); return g; };
export const kasten = (x, y, z, bx, by, bz, dreh = 0) => uvMeter(new THREE.BoxGeometry(bx, by, bz).applyMatrix4(lage(x, y, z, dreh)));
// Drehkörper: einmal herum = eine Marmorkachel (2,40 m), nach oben die Länge des Umrisses; so gibt es keine Naht
export const drehkoerper = (punkte, seiten = 24) => { const g = new THREE.LatheGeometry(punkte.map(p => new THREE.Vector2(...p)), seiten), t = g.attributes.uv, n = punkte.length, l = [0]; for (let i = 1; i < n; i++) l.push(l[i - 1] + Math.hypot(punkte[i][0] - punkte[i - 1][0], punkte[i][1] - punkte[i - 1][1])); for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * 2.4, l[i % n]); return g; };
export const stein = (x, y, z, bx, by, bz, fase = 0.018) => uvFlach(new RoundedBoxGeometry(bx, by, bz, 1, fase).applyMatrix4(lage(x, y, z)));   // Kasten mit gebrochenen Kanten
export const stab = (a, b, breite, hoehe = breite) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = B.clone().sub(A), len = l.length(); l.normalize();
  const q = new THREE.Vector3().crossVectors(oben, l); if (q.lengthSq() < 1e-6) q.set(1, 0, 0); q.normalize();
  return new THREE.BoxGeometry(breite, hoehe, len).applyMatrix4(new THREE.Matrix4().makeBasis(q, new THREE.Vector3().crossVectors(l, q), l).setPosition(A.add(B).multiplyScalar(0.5)));
};
export const flaeche = (form, m) => { const g = new THREE.ShapeGeometry(form, 12); g.applyMatrix4(m); return uvMeter(g); };

export class Bau {
  constructor() { this.teile = new Map(); this.instanzen = []; }
  dazu(mat, ...g) { if (!this.teile.has(mat)) this.teile.set(mat, []); this.teile.get(mat).push(...g); }
  viele(name, mat, geo, matrizen, farben = null) { this.instanzen.push({ name, mat, geo: rein(geo), matrizen, farben }); }
  netze(materialien) {
    const gruppe = new THREE.Group(), stoff = n => { if (!materialien[n]) throw new Error('Material fehlt: ' + n); return materialien[n]; };
    for (const [n, l] of this.teile) { const m = new THREE.Mesh(verbinden(l), stoff(n)); m.name = n; gruppe.add(m); }
    for (const t of this.instanzen) {
      const m = new THREE.InstancedMesh(t.geo, stoff(t.mat), t.matrizen.length); m.name = t.name;
      t.matrizen.forEach((q, i) => m.setMatrixAt(i, q)); t.farben?.forEach((f, i) => m.setColorAt(i, new THREE.Color(...f))); m.computeBoundingSphere(); gruppe.add(m);
    }
    return gruppe;
  }
}
