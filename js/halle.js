// Rohbau der Zisterne: Säulen, Gewölbe, Wände, Boden, Steg, Treppe, Lampen. Die Medusa-Köpfe kommen aus medusa.js.
import * as THREE from 'three';
import { M, saeuleX, saeuleZ, WAND_X, WAND_Z, FLAECHEN, UMRISS, ABSATZ_Y, GANG_ENDE, OBEN_Y, bodenhoehe, istMedusa, istTraene, istPfeiler, istVerdeckt, hinterMauer, TRENNMAUER, BECKEN, karte, deckenhoehe, zufall } from './masse.js';
import { LAMPEN, MEDUSA_LICHT, STRAHLER, LED_Y } from './lampen.js';
import { KAPITELL, kapitellForm } from './kapitell.js';
import { lage, uvFlach, kasten, stein, drehkoerper, stab, verbinden } from './bau.js';

const { gurt: G, kappe: K, kaempfer: KY, saeule: S } = M, I = M.abstand / 2 - G.halb;

// Gewölbekappe eines Felds: vier Dreiecke, die an den Graten zusammenstoßen; Ziegelschichten laufen gleich mit den Rändern
export function kappeForm(ns = 14, nt = 7) {
  const teile = [], h = (s, t) => K.stich * (1 - s * s * t * t) * (1 - t * t) + Math.sqrt(K.radius ** 2 - (s * t * I) ** 2);
  for (let d = 0; d < 4; d++) {
    const p = [], n = [], uv = [], ix = [], e = 1e-3;
    const P = (s, t) => new THREE.Vector3(s * t * I, h(s, t), t * I);
    for (let b = 0; b <= nt; b++) for (let a = 0; a <= ns; a++) {
      const s = a / ns * 2 - 1, t = b / nt, tt = Math.max(t, 0.02), o = P(s, t), q = P(s, tt), du = P(s + e, tt).sub(q), dv = P(s, tt - e).sub(q).negate(), N = du.cross(dv).normalize(); if (N.y > 0) N.negate();
      p.push(...o); n.push(...N); uv.push(o.x, o.z);
      if (a < ns && b < nt) { const k = b * (ns + 1) + a; ix.push(k, k + 1, k + ns + 1, k + 1, k + ns + 2, k + ns + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    teile.push(g.applyMatrix4(lage(0, KY, 0, d * Math.PI / 2)));
  }
  return verbinden(teile);
}
// Gurtbogen, spannt in x-Richtung, Mitte bei 0
export function gurtForm(n = 22) {
  const p = [], N = [], uv = [], ix = [], b = G.halb, R = G.radius, A = R + G.dicke;
  const streifen = (f) => { const k0 = p.length / 3; for (let i = 0; i <= n; i++) { const w = Math.PI * i / n; f(-Math.cos(w), Math.sin(w), w * R); } for (let i = 0; i < n; i++) { const k = k0 + i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } };
  streifen((c, s, l) => { p.push(c * R, KY + s * R, -b, c * R, KY + s * R, b); N.push(-c, -s, 0, -c, -s, 0); uv.push(0, l, 2 * b, l); });
  for (const v of [-1, 1]) streifen((c, s, l) => { const a = [c * R, KY + s * R, v * b], o = [c * A, KY + s * A, v * b]; p.push(...(v > 0 ? [...a, ...o] : [...o, ...a])); N.push(0, 0, v, 0, 0, v); uv.push(...(v > 0 ? [0, l, G.dicke, l] : [G.dicke, l, 0, l])); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}

// ---- Säulenteile, Fuß bei y = 0
const sockelA = () => verbinden([stein(0, 0.21, 0, S.sockelA, 0.42, S.sockelA), stein(0, 0.5, 0, 1.2, 0.18, 1.2), drehkoerper([[0.6, 0.59], [0.62, 0.65], [0.58, 0.72], [0.5, 0.75], [0.49, 0.8], [0.53, 0.86], [0.49, 0.93], [0.4, 0.96], [0.3, 0.965]])]);
const sockelB = () => verbinden([stein(0, 0.18, 0, S.sockelB, 0.36, S.sockelB), drehkoerper([[0.54, 0.36], [0.55, 0.42], [0.49, 0.48], [0.4, 0.52], [0.3, 0.525]])]);
const HOEHE_A = 0.95, HOEHE_B = 0.5;
const schaft = () => drehkoerper([[1.04, 0], [1.04, 0.012], [1, 0.02], [0.985, 0.3], [0.94, 0.65], [S.oben / S.unten, 0.975], [S.oben / S.unten + 0.115, 0.985], [S.oben / S.unten + 0.115, 1]], 28);
// Pfeiler: um eine alte Säule gemauert, Steinsockel, oben in die Bögen hinein
let pfeilerHoch = 0; for (let a = -1; a <= 1; a += 0.05) for (const [u, v] of [[a, 1], [1, a]]) pfeilerHoch = Math.max(pfeilerHoch, deckenhoehe(saeuleX(6) + u * M.pfeiler.halb, saeuleZ(14) + v * M.pfeiler.halb));
const pfeilerBauen = (bau, x, z) => { const p = M.pfeiler, b = p.halb * 2, y1 = pfeilerHoch + 0.03; bau.dazu('marmor', stein(x, p.sockel / 2, z, b + 0.06, p.sockel, b + 0.06)); bau.dazu('mauer', kasten(x, (p.sockel + y1) / 2, z, b, y1 - p.sockel, b)); };
// Stern aus sechs flachen Rippen auf der Ankerplatte
const sternForm = r => { const p = [], n = [], ix = [], x = 0.4785; for (let k = 0; k < 6; k++) { const w = k * Math.PI / 3 + 0.26, c = Math.cos(w), s = Math.sin(w), b = 0.011, h = 0.014; for (const v of [-1, 1]) { const o = p.length / 3, a = [[x + h, 0, 0], [x + h * 0.4, c * r, s * r], [x, -s * b * v, c * b * v], [x, c * r - s * b * v, s * r + c * b * v]]; for (const q of a) { p.push(...q); n.push(0.6, -s * 0.8 * v, c * 0.8 * v); } ix.push(...(v > 0 ? [o, o + 1, o + 2, o + 2, o + 1, o + 3] : [o, o + 2, o + 1, o + 2, o + 3, o + 1])); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); return g; };
export function halleBauen(bau) {
  const rz = zufall(532), n = { sockelA: [], sockelB: [], schaft: [], rau: [], traene: [], ring: [], kap: KAPITELL.map(() => []) }, f = { sockelA: [], sockelB: [], schaft: [], rau: [], traene: [], kap: KAPITELL.map(() => []) };
  // Verziert oder schlicht nach dem Plan im PDF (KARTE in masse.js); welche elf davon halb fertig sind (S. 54), ist gelost
  const rk = zufall(1893), sorte = Array(M.quer * M.laengs).fill(2), frei = sorte.map((_, k) => k).filter(k => { const i = Math.floor(k / M.laengs), j = k % M.laengs; return karte(i, j) === 'k' && !istTraene(i, j) && !istMedusa(i, j); }); for (let k = frei.length - 1; k > 0; k--) { const q = Math.floor(rk() * (k + 1)); [frei[k], frei[q]] = [frei[q], frei[k]]; }
  frei.forEach((k, n) => { sorte[k] = n < 11 ? 1 : 0; }); for (const q of M.medusa) if (karte(q.i, q.j) === 'k') sorte[q.i * M.laengs + q.j] = 0; const rr = zufall(77); sorte.forEach((v, k) => { if (v === 2 && rk() < 0.5) sorte[k] = 3; });
  const steine = [[0.98, 0.92, 0.82], [0.92, 0.9, 0.87], [1.02, 0.92, 0.78], [0.8, 0.77, 0.74], [0.95, 0.82, 0.72]], ton = () => { const s = steine[Math.floor(rz() * steine.length)], h = 0.88 + rz() * 0.22; return s.map(v => v * h); };
  for (let i = 0; i < M.quer; i++) for (let j = 0; j < M.laengs; j++) {
    const x = saeuleX(i), z = saeuleZ(j), m = istMedusa(i, j), d = rz() * 6.28, tr = istTraene(i, j), k = sorte[i * M.laengs + j], a = !tr && (m || rz() < 0.55), farbe = ton(), beton = karte(i, j) === 'b', dick = m ? 0.95 : tr ? 1 : (0.93 + rz() * 0.13) * (beton ? 1.16 : 1), rau = !m && !beton && rr() < 0.27;
    if (istPfeiler(i, j)) { pfeilerBauen(bau, x, z); continue; } if (istVerdeckt(i, j)) continue;
    const y0 = m ? m.schaft : a ? HOEHE_A : HOEHE_B, y1 = S.hoehe - KAPITELL[k].hoehe, dreh = Math.floor(rz() * 4) * Math.PI / 2;
    if (!m) { (a ? n.sockelA : n.sockelB).push(lage(x, 0, z, (rz() - 0.5) * 0.05)); (a ? f.sockelA : f.sockelB).push(ton()); }
    const art = tr ? 'traene' : rau ? 'rau' : 'schaft'; if (beton) farbe.splice(0, 3, 0.8, 0.78, 0.75); n[art].push(lage(x, y0, z, tr ? 0 : d, S.unten * dick, y1 - y0, S.unten * dick)); f[art].push(farbe);
    n.kap[k].push(lage(x, y1, z, dreh)); f.kap[k].push(ton());
    for (const y of [1.15 + rz() * 0.3, 2.3 + rz() * 0.5, 3.6 + rz()]) if (y > y0 && rz() < 0.6 && !tr && !beton) { const v = (y - y0) / (y1 - y0), r = S.unten * dick * (v < 0.3 ? 1 - 0.05 * v : 0.985 - (v - 0.3) * 0.129) + 0.014; n.ring.push(lage(x, y, z, d, r, 0.055, r)); }
  }
  bau.viele('sockelA', 'marmor', sockelA(), n.sockelA, f.sockelA); bau.viele('sockelB', 'marmor', sockelB(), n.sockelB, f.sockelB); bau.viele('schaft', 'saeule', schaft(), n.schaft, f.schaft); bau.viele('schaft-rau', 'saeulerau', schaft(), n.rau, f.rau); bau.viele('traenensaeule', 'traene', drehkoerper([[1, 0], [0.99, 0.3], [0.95, 0.65], [S.oben / S.unten, 1]], 48), n.traene, f.traene);
  KAPITELL.forEach(({ name }, k) => bau.viele('kapitell-' + name, 'kapitell', kapitellForm(name), n.kap[k], f.kap[k]));
  bau.viele('ring', 'rostband', verbinden([new THREE.CylinderGeometry(1, 1, 1, 28, 1, false), ...[-0.05, 0.05].map(z => new THREE.BoxGeometry(0.13, 1, 0.03).translate(1.04, 0, z)), new THREE.CylinderGeometry(0.028, 0.028, 0.2, 6).scale(1, 1, 7).rotateX(Math.PI / 2).translate(1.06, 0, 0)]), n.ring);   // mit Laschen und Schraube

  // ---- Gewölbe: 13 x 29 Felder; am Rand auf 4,20 m gestaucht
  const xs = [-WAND_X, ...Array.from({ length: M.quer }, (_, i) => saeuleX(i)), WAND_X], zs = [-WAND_Z, ...Array.from({ length: M.laengs }, (_, j) => saeuleZ(j)), WAND_Z], kap = [], gurt = [], pf = [], st = [], pl = [];
  for (let a = 0; a < xs.length; a++) for (let b = 0; b < zs.length; b++) {
    const X = xs[a], Z = zs[b], dx = xs[a + 1] - X, dz = zs[b + 1] - Z, A = M.abstand, randX = a === 0 || a === xs.length - 1, randZ = b === 0 || b === zs.length - 1, weg = (...e) => e.every(([p, q]) => hinterMauer(Math.max(p, -WAND_X + 0.01), q));   // ganz hinter der Trennmauer: weglassen
    if (dx && dz && !weg([X, Z], [X + dx, Z], [X, Z + dz], [X + dx, Z + dz])) kap.push(lage(X + dx / 2, 0, Z + dz / 2, 0, dx / A, 1, dz / A));
    const wx = !dx || weg([X, Z], [X + dx, Z]), wz = !dz || weg([X, Z], [X, Z + dz]), wp = weg([X, Z]);
    if (!wx) gurt.push(lage(X + dx / 2, 0, Z, 0, dx / A, 1, 1));
    if (!wz) gurt.push(lage(X, 0, Z + dz / 2, Math.PI / 2, dz / A, 1, 1));
    if (!wp) pf.push(lage(X, 0, Z));
    if (!wx && !randZ) st.push(lage(X + dx / 2, M.stange.y, Z, 0, dx, 1, 1)); if (!wz && !randX) st.push(lage(X, M.stange.y - 0.07, Z + dz / 2, Math.PI / 2, dz, 1, 1));
    if (!randX && !randZ && !wp) for (let k = 0; k < 4; k++) pl.push(lage(X, M.stange.y + (k % 2 ? -0.07 : 0) + 0.02, Z, k * Math.PI / 2));
  }
  bau.viele('kappe', 'gewoelbe', kappeForm(), kap); bau.viele('gurt', 'gurt', gurtForm(), gurt); bau.viele('pfeiler', 'ziegel', kasten(0, (S.hoehe + KY + 0.75) / 2, 0, 0.9, KY + 0.75 - S.hoehe, 0.9), pf);
  bau.viele('stange', 'edelstahl', new THREE.CylinderGeometry(M.stange.r, M.stange.r, 1, 6, 1, true).rotateZ(Math.PI / 2), st);
  bau.viele('platte', 'edelstahl', verbinden([sternForm(M.stange.platte * 0.96), new THREE.CylinderGeometry(M.stange.platte, M.stange.platte, 0.025, 14).rotateZ(Math.PI / 2).translate(0.465, 0, 0), new THREE.CylinderGeometry(0.04, 0.04, 0.09, 6).rotateZ(Math.PI / 2).translate(0.5, 0, 0)]), pl);

  // ---- Wände, Boden, Wasser
  const H = KY + K.radius + K.stich + 0.8, e = M.ecke, wand = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), g = new THREE.PlaneGeometry(l, H); g.attributes.uv.array.forEach((v, i, q) => { q[i] = v * (i % 2 ? H : l); }); g.applyMatrix4(lage((ax + bx) / 2, H / 2, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax))); bau.dazu('wand', g); };
  wand(-WAND_X + e, -WAND_Z, WAND_X - e, -WAND_Z); wand(WAND_X - e, -WAND_Z, WAND_X, -WAND_Z + e); wand(WAND_X, -WAND_Z + e, WAND_X, WAND_Z - e); wand(WAND_X, WAND_Z - e, WAND_X - e, WAND_Z);
  wand(-WAND_X + e, WAND_Z, -WAND_X, WAND_Z - e); wand(-WAND_X, WAND_Z - e, -WAND_X, -WAND_Z + e); wand(-WAND_X, -WAND_Z + e, -WAND_X + e, -WAND_Z);
  {   // Trennmauer aus Bruchstein: nur die sichtbare Seite, geht durch das Gewölbe hindurch
    let l = 0; for (let k = 1; k < TRENNMAUER.length; k++) { const [ax, az] = TRENNMAUER[k - 1], [bx, bz] = TRENNMAUER[k], d = Math.hypot(bx - ax, bz - az), g = new THREE.PlaneGeometry(d, H), t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, l + t.getX(i) * d, t.getY(i) * H); g.applyMatrix4(lage((ax + bx) / 2, H / 2, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax))); bau.dazu('bruchstein', g); l += d; }
  }
  const T = M.treppe, q = T.gang, tuer = 2.45;
  { const s = new THREE.Shape([[-WAND_X + e, 0], [WAND_X - e, 0], [WAND_X - e, H], [-WAND_X + e, H]].map(p => new THREE.Vector2(...p))), r = (q.x1 - q.x0) / 2, l = new THREE.Path(); l.moveTo(q.x0, ABSATZ_Y); l.lineTo(q.x1, ABSATZ_Y); l.lineTo(q.x1, ABSATZ_Y + tuer - r); l.absarc((q.x0 + q.x1) / 2, ABSATZ_Y + tuer - r, r, 0, Math.PI); s.holes.push(l);
    const g = new THREE.ShapeGeometry(s, 14), i = g.index.array; for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; const nn = g.attributes.normal; for (let k = 0; k < nn.count; k++) nn.setXYZ(k, 0, 0, -1); g.translate(0, 0, WAND_Z); bau.dazu('wand', g); }
  bau.dazu('boden', new THREE.PlaneGeometry(WAND_X * 2, WAND_Z * 2).rotateX(-Math.PI / 2)); { const g = bau.teile.get('boden')[0], p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i), p.getZ(i)); }
  bau.dazu('wasser', new THREE.PlaneGeometry(WAND_X * 2, WAND_Z * 2).rotateX(-Math.PI / 2).translate(0, M.wasser, 0));

  // ---- Treppe: 26 Stufen an der Wand, Absatz, dann 26 Stufen durch Mauer und Erdreich
  const zm = (T.z0 + WAND_Z) / 2, zb = WAND_Z - T.z0, stufe = (x0, x1, y) => { bau.dazu('stufe', kasten((x0 + x1) / 2, y - 0.03, zm, x1 - x0 + 0.03, 0.06, zb + 0.04)); bau.dazu('ziegel', kasten((x0 + x1) / 2, (y - 0.06) / 2, zm, x1 - x0, y - 0.06, zb)); };
  let x = T.unten; for (let i = 1; i <= T.stufen; i++) { stufe(x - T.tritt, x, M.steg.y + i * T.steigung); x -= T.tritt; if (i === T.stufen / 2) { stufe(x - T.podest, x, M.steg.y + i * T.steigung + 0.001); x -= T.podest; } }
  stufe(T.absatz, x, ABSATZ_Y);
  const gm = (q.x0 + q.x1) / 2, gb = q.x1 - q.x0;
  for (let i = 1; i <= q.stufen; i++) { const z0 = WAND_Z + (i - 1) * q.tritt, y = ABSATZ_Y + i * T.steigung; bau.dazu('stufe', kasten(gm, y - 0.15, z0 + q.tritt / 2, gb, 0.3, q.tritt)); }
  const lang = GANG_ENDE - WAND_Z, steil = Math.atan2(OBEN_Y - ABSATZ_Y, lang), dach = Math.hypot(OBEN_Y - ABSATZ_Y, lang), seite = o => bau.dazu('ziegel', kasten(o, (ABSATZ_Y + OBEN_Y + tuer) / 2, WAND_Z + lang / 2 + 0.01, 0.3, OBEN_Y + tuer - ABSATZ_Y + 1, lang));
  seite(q.x0 - 0.15); seite(q.x1 + 0.15); { const v = 0.1 / lang; bau.dazu('ziegel', uvFlach(stab([gm, ABSATZ_Y + tuer + 0.16 + v * (OBEN_Y - ABSATZ_Y), WAND_Z + 0.1], [gm, OBEN_Y + tuer + 0.16, GANG_ENDE], gb + 0.6, 0.3)), kasten(gm, ABSATZ_Y + tuer + 0.47, WAND_Z + 0.12, gb + 0.6, 0.7, 0.2)); }
  bau.dazu('tuer', kasten(gm, OBEN_Y + 1.1, GANG_ENDE - 0.02, 1.3, 2.2, 0.08)); bau.dazu('ziegel', kasten(gm, OBEN_Y + 1.5, GANG_ENDE + 0.15, gb + 0.6, 4, 0.3));

  // ---- Steg: Platten, Randträger, Füße; Geländer am Umriss
  const Y = M.steg.y, D = M.steg.dicke; for (const [k, g] of FLAECHEN.entries()) if (g.name === 'Steg') bau.dazu('rost', kasten((g.x0 + g.x1) / 2, Y - D / 2 - k * 0.0006, (g.z0 + g.z1) / 2, g.x1 - g.x0, D, g.z1 - g.z0));
  for (const g of FLAECHEN) if (g.name === 'Steg') { const lz = g.z1 - g.z0 > g.x1 - g.x0, a0 = lz ? g.z0 : g.x0, a1 = lz ? g.z1 : g.x1; for (let a = a0 + 0.4; a < a1; a += 2.4) for (const o of [0.25, 0.75]) { const c = lz ? g.x0 + (g.x1 - g.x0) * o : g.z0 + (g.z1 - g.z0) * o; bau.dazu('stahl', lz ? kasten(c, Y / 2 - D / 2, a, 0.08, Y - D, 0.08) : kasten(a, Y / 2 - D / 2, c, 0.08, Y - D, 0.08)); } }
  const gh = M.steg.gelaender;
  for (const u of UMRISS) {
    if (u.art === 'Kante') {   // Becken und Wandseite: Stahlträger mit kleinem Rand, kein Geländer
      const Q = (t, h) => [u.x0 + (u.x1 - u.x0) * t - u.nx * 0.01, Y + h, u.z0 + (u.z1 - u.z0) * t - u.nz * 0.01]; bau.dazu('stahl', stab(Q(0, -0.09), Q(1, -0.09), 0.05, 0.2)); continue;
    }
    if (u.art !== 'Geländer') continue;
    const l = Math.hypot(u.x1 - u.x0, u.z1 - u.z0), P = (t, h, ein = 0.05) => { const X = u.x0 + (u.x1 - u.x0) * t + u.nx * ein, Z = u.z0 + (u.z1 - u.z0) * t + u.nz * ein, i = 1e-4; return [X, bodenhoehe(Math.min(Math.max(X, Math.min(u.x0, u.x1) + (u.nz ? i : -9)), Math.max(u.x0, u.x1) - (u.nz ? i : -9)), Z) + h, Z]; };
    const lauf = T.stufen / 2 * T.tritt, halt = [0, 1]; if (u.nz && u.z0 >= T.z0 - 0.01 && u.x1 <= T.unten + 0.01) for (const k of [T.oben, T.oben + lauf, T.unten - lauf]) if (k > u.x0 && k < u.x1) halt.push((k - u.x0) / l);
    halt.sort((a, b) => a - b);
    const treppe = u.x1 <= T.unten + 0.01 && u.z0 >= T.z0 - 0.01;
    for (let k = 0; k < halt.length - 1; k++) {
      const t0 = halt[k], t1 = halt[k + 1], felder = Math.max(1, Math.round((t1 - t0) * l / 1.6));
      for (const h of [gh, 0.72, 0.42, 0.12]) bau.dazu('stahl', stab(P(t0, h), P(t1, h), h === gh ? 0.05 : 0.018, h === gh ? 0.03 : 0.018));
      bau.dazu('led', stab(P(t0, LED_Y, 0.068), P(t1, LED_Y, 0.068), 0.014, 0.012));   // Lichtleiste am Fuß des Geländers (PDF S. 131)
      if (!treppe) bau.dazu('stahl', stab(P(t0, -0.12, -0.02), P(t1, -0.12, -0.02), 0.05, 0.22));
      for (let i = 0; i <= felder; i++) { const t = t0 + (t1 - t0) * i / felder, a = P(t, -0.05), b = P(t, gh); bau.dazu('stahl', stab(a, b, u.nx ? 0.014 : 0.05, u.nx ? 0.05 : 0.014)); }
    }
  }

  // ---- Strahler über dem Medusa-Becken: hängen an den Zugstangen
  { const hoch = new THREE.Vector3(0, -1, 0), a = new THREE.Vector3(), l = STRAHLER.map(s => new THREE.Matrix4().compose(new THREE.Vector3(...s.ort), new THREE.Quaternion().setFromUnitVectors(hoch, a.set(...s.achse)), new THREE.Vector3(1, 1, 1)));
    bau.viele('strahler', 'eisen', verbinden([new THREE.CylinderGeometry(0.05, 0.075, 0.2, 14, 1, true).translate(0, 0.02, 0), new THREE.CylinderGeometry(0.05, 0.05, 0.01, 14).translate(0, 0.12, 0)]), l); bau.viele('strahlerglas', 'strahlerglas', new THREE.CylinderGeometry(0.066, 0.066, 0.01, 14).translate(0, -0.07, 0), l);
    bau.viele('strahlerhalter', 'eisen', kasten(0, 0.1, 0, 0.02, 0.2, 0.02), STRAHLER.map(s => lage(s.ort[0], s.ort[1] + 0.04, s.ort[2]))); }
  // ---- Münzen auf dem Grund des Beckens (B: Tekins Fotos)
  { const zm2 = zufall(2024), o = [], f2 = []; while (o.length < 420) { const x = BECKEN.x0 + zm2() * (BECKEN.x1 - BECKEN.x0), z = BECKEN.z0 + zm2() * (BECKEN.z1 - BECKEN.z0); if (M.medusa.some(m => Math.max(Math.abs(x - saeuleX(m.i)), Math.abs(z - saeuleZ(m.j))) < 1.15) || zm2() > 0.35 + 0.65 * Math.exp(-Math.min(...M.medusa.map(m => Math.hypot(x - saeuleX(m.i), z - saeuleZ(m.j)) - 1.3)))) continue; const r = 0.009 + zm2() * 0.0045; o.push(lage(x, 0.004, z, zm2() * 6, r, 1, r)); f2.push([[1, 0.95, 0.85], [1, 0.8, 0.5], [0.8, 0.5, 0.33]][Math.floor(zm2() * 2.5)]); }
    bau.viele('muenze', 'muenze', new THREE.CylinderGeometry(1, 1, 0.003, 10), o, f2); }

  // ---- Lampen im Wasser und auf den Kapitellen
  for (const [name, l] of Object.entries(LAMPEN)) { const o = []; for (let i = 0; i < M.quer; i++) for (let j = 0; j < M.laengs; j++) if (!istVerdeckt(i, j) && (name === 'unten' || !istPfeiler(i, j))) for (const s of [-1, 1]) { const ab = name === 'unten' && istMedusa(i, j) ? MEDUSA_LICHT.ab : l.ab; o.push(lage(saeuleX(i) + s * ab, l.y - 0.045, saeuleZ(j) + s * ab)); }
    bau.viele('lampe-' + name, 'lampe', verbinden([new THREE.CylinderGeometry(0.046, 0.045, 0.07, 12), new THREE.LatheGeometry([[0.05, -0.04], [0.064, -0.035], [0.068, 0.036], [0.062, 0.047], [0.05, 0.047], [0.046, 0.03]].map(p => new THREE.Vector2(...p)), 10)]), o);   // Glas im Metallring
    if (name === 'oben') bau.viele('halter', 'eisen', stab([-0.27, 0, -0.27], [0, 0, 0], 0.03, 0.02), o.map((q, i) => new THREE.Matrix4().copy(q).multiply(lage(0, -0.03, 0, i % 2 ? 0 : Math.PI)))); }
}
