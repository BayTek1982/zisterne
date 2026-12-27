// Farben und Licht. Direktes Lampenlicht mit Säulenschatten wird hier gerechnet, das zurückgeworfene Licht kommt aus dem Lichtgitter (Blender).
// Oberflächen: eigene Kacheln aus werkzeug/texturen.py, dazu Nässe, Kalk, Wasserränder und Grün.
import * as THREE from 'three';
import { Fn, If, vec2, vec3, float, positionWorld, normalWorld, cameraPosition, uv, floor, fract, clamp, dot, cross, max, min, mix, smoothstep, pow, abs, sign, uniform, length, step, select, texture, texture3D, varying, instanceIndex, hash, positionGeometry, time } from 'three/tsl';
import { M, saeuleX, saeuleZ, WAND_X, WAND_Z, OBEN_Y, GANG_ENDE, STEG_TEILE, RUNDGANG, istVerdeckt } from './masse.js';
import { LAMPEN, MEDUSA_LICHT as ML, STRAHLER, LED_Y, WEICH, SCHATTEN_R, GITTER, FENSTER, RAND } from './lampen.js';

export const L = { unten: uniform(new THREE.Color(1, 0.76, 0.48).multiplyScalar(2.5)), oben: uniform(new THREE.Color(1, 0.79, 0.56).multiplyScalar(1.37)), medusa: uniform(new THREE.Color(1, 0.86, 0.68).multiplyScalar(14)), flimmern: uniform(1), led: uniform(new THREE.Color(1, 0.82, 0.6).multiplyScalar(0.22)), indirekt: uniform(0.58), rand: uniform(1), stegschatten: uniform(1), grund: uniform(0.004) };
// Zwei Lichtstimmungen: warm (wie im Zielbild) und türkis (wie auf Tekins Fotos von 2024)
const WARM = ['unten', 'oben', 'led'].map(n => [n, L[n].value.clone()]), TUERKIS = { unten: new THREE.Color(0.06, 0.7, 0.8).multiplyScalar(1.25), oben: new THREE.Color(0.75, 0.85, 1).multiplyScalar(0.3), led: new THREE.Color(1, 0.86, 0.7).multiplyScalar(0.1) };
export function lichtStimmung(tuerkis) { for (const [n, f] of WARM) L[n].value.copy(tuerkis ? TUERKIS[n] : f); }
const A = M.abstand, x0 = saeuleX(0), z0 = saeuleZ(0);

export async function lichtLaden() {
  const [nx, ny, nz] = GITTER.zahl, hol = async n => {
    const a = await fetch('licht/' + n + '.bin'); if (!a.ok) throw new Error('Licht fehlt: ' + n); const d = new Uint16Array(await a.arrayBuffer()); if (d.length !== nx * ny * nz * 24) throw new Error('Licht passt nicht: ' + n + '. Bitte werkzeug/licht.bat starten.');
    const e = nx * ny * 4, s = nz + 2, D = new Uint16Array(e * s * 6); for (let r = 0; r < 6; r++) for (let k = 0; k < s; k++) { const q = (r * nz + (k + nz - 1) % nz) * e; D.set(d.subarray(q, q + e), (r * s + k) * e); }   // je Richtung vorn und hinten eine Scheibe mehr: so mischt die Karte selbst
    const t = new THREE.Data3DTexture(D, nx, ny, s * 6); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
  };
  const [rx, ry, rz] = [RAND.mitten[0] * 2 + 5, RAND.y[2], RAND.mitten[1] * 2 + 5], roh = async n => {   // Abweichung der echten Halle vom wiederholten Feld
    const a = await fetch('licht/rand-' + n + '.bin'); if (!a.ok) throw new Error('Licht fehlt: rand-' + n + '. Bitte werkzeug/licht.bat starten.'); const d = new Uint16Array(await a.arrayBuffer()); if (d.length !== rx * ry * rz * 24) throw new Error('Licht passt nicht: rand-' + n); return d;
  };
  const [unten, oben, ru, ro] = await Promise.all([hol('unten'), hol('oben'), roh('unten'), roh('oben')]), H = THREE.DataUtils, d = new Uint16Array(ru.length / 2);
  // Nur die Helligkeit, beide Lampenarten in einem Bild: Rot = unten, Grün = oben. Das spart die Hälfte der Zugriffe
  const hell = (q, k) => H.toHalfFloat(H.fromHalfFloat(q[k]) * 0.35 + H.fromHalfFloat(q[k + 1]) * 0.5 + H.fromHalfFloat(q[k + 2]) * 0.15); for (let k = 0; k < d.length / 2; k++) { d[k * 2] = hell(ru, k * 4); d[k * 2 + 1] = hell(ro, k * 4); }
  const rand = new THREE.Data3DTexture(d, rx, ry * 6, rz); rand.format = THREE.RGFormat; rand.type = THREE.HalfFloatType; rand.minFilter = rand.magFilter = THREE.LinearFilter; rand.needsUpdate = true; return { unten, oben, rand };
}

const GROESSE = { schaft: 2.4, ziegel: 2.8, putz: 3, bruchstein: 3, marmor: 2.4, boden: 3.2 };   // Meter je Kachel
const HANDY = matchMedia('(pointer: coarse)').matches;
export async function texturenLaden() {
  const T = {}, hol = async (datei, farbe) => {
    const kopf = datei.startsWith('medusa'), a = await fetch((kopf ? 'modelle/' : 'texturen/') + datei + '.webp'); if (!a.ok) throw new Error('Oberfläche fehlt: ' + datei + '. Bitte ' + (kopf ? 'werkzeug/medusa.bat' : 'python werkzeug/texturen.py') + ' starten.');
    const wie = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let b = await createImageBitmap(await a.blob(), { ...wie, imageOrientation: 'flipY' });
    if (HANDY && b.width > 512) { const k = await createImageBitmap(b, { ...wie, resizeWidth: b.width / 2, resizeHeight: b.height / 2, resizeQuality: 'high' }); b.close(); b = k; }   // Handy: halbe Kantenlänge, sonst reicht der Grafikspeicher nicht
    const t = T[datei] = new THREE.Texture(b); t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = farbe ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
  };
  await Promise.all([hol('fleck'), hol('rau-n'), hol('kapitell-n'), hol('traene-n'), ...Object.keys(GROESSE).flatMap(n => [hol(n + '-f', true), hol(n + '-n')]), ...M.medusa.flatMap(m => [hol('medusa-' + m.datei + '-f', true), hol('medusa-' + m.datei + '-n')])]); return T;
}

export function stoffeBauen(gitter, T) {
  const [nx, ny, nz] = GITTER.zahl;
  const indirekt = Fn(([p, n]) => {   // Gitter: ein Feld mit der Säule in der Mitte, wiederholt; hinter der letzten Säule bleibt es bei der Feldmitte stehen
    const q = p.add(n.mul(0.1)), lx = clamp(q.x, x0 - A / 2 + 0.12, -x0 + A / 2 - 0.12).sub(x0).div(A).add(0.5), lz = clamp(q.z, z0 - A / 2 + 0.12, -z0 + A / 2 - 0.12).sub(z0).div(A).add(0.5);
    const u = fract(lx), h = clamp(q.y.sub(GITTER.unten).div(GITTER.oben - GITTER.unten), 0, 1).mul(ny - 1).add(0.5).div(ny), t = fract(lz).mul(nz).add(1), nn = n.mul(n);
    const platz = (v, n) => { const w = abs(v), k = n * A; return min(w.div(A), n).add(clamp(w.sub(k).div(RAND.feld), 0, 1)).add(clamp(w.sub(k + RAND.feld).div(RAND.wand), 0, 1)).mul(sign(v)).add(n + 2.5).div(n * 2 + 5); };   // Stelle im groben Gitter der ganzen Halle
    const R = vec3(platz(p.x, RAND.mitten[0]), clamp(p.y.sub(RAND.y[0]).div(RAND.y[1] - RAND.y[0]), 0, 1).mul(RAND.y[2] - 1).add(0.5), platz(p.z, RAND.mitten[1])).toVar();
    const lies = seite => { const w = vec3(u, h, t.add(seite.mul(nz + 2)).div((nz + 2) * 6)), v = vec3(R.x, R.y.add(seite.mul(RAND.y[2])).div(RAND.y[2] * 6), R.z), r = mix(vec2(1), texture3D(gitter.rand, v).level(0).rg, L.rand), aus = (g, k, farbe) => texture3D(g, w).level(0).rgb.mul(k).mul(farbe); return aus(gitter.unten, r.x, L.unten).add(aus(gitter.oben, r.y, L.oben)); };
    return lies(select(n.x.greaterThan(0), float(0), float(1))).mul(nn.x).add(lies(select(n.y.greaterThan(0), float(2), float(3))).mul(nn.y)).add(lies(select(n.z.greaterThan(0), float(4), float(5))).mul(nn.z));
  });
  // Abstand zum Stegrand (innen negativ) als kleine Karte von oben, 10 cm je Punkt: schneller als die Formel
  const SB = Math.ceil(WAND_X * 20), SH = Math.ceil(WAND_Z * 20), sd = new Uint16Array(SB * SH); for (let k = 0; k < SH; k++) for (let i = 0; i < SB; i++) { const x = (i + 0.5) / 10 - SB / 20, z = (k + 0.5) / 10 - SH / 20; let m = 2; for (const [mx, a, mz, b] of STEG_TEILE) m = Math.min(m, Math.max(Math.abs(x - mx) - a, Math.abs(z - mz) - b)); sd[k * SB + i] = THREE.DataUtils.toHalfFloat(m); }
  const sk = new THREE.DataTexture(sd, SB, SH, THREE.RedFormat, THREE.HalfFloatType); sk.minFilter = sk.magFilter = THREE.LinearFilter; sk.needsUpdate = true;
  const steg = q => texture(sk, q.mul(10).div(vec2(SB, SH)).add(0.5)).level(0).r, stegY = M.steg.y - M.steg.dicke / 2;   // Abstand zum Stegrand, innen negativ
  // direktes Licht: zurück kommt das weiche Licht; glanz > 0 rechnet dazu den Lampenglanz auf nassem Stein
  const istM = c => M.medusa.map(m => step(abs(c.x.sub(saeuleX(m.i))).add(abs(c.y.sub(saeuleZ(m.j)))), 0.1)).reduce((a, b) => a.add(b));   // 1 bei den Säulen auf den Medusa-Köpfen
  const reihen = []; for (let i = 0; i < M.quer; i++) { const j = Array.from({ length: M.laengs }, (_, j) => j).filter(j => istVerdeckt(i, j)); if (!j.length) continue; const r = [Math.min(...j) - 0.5, Math.max(...j) + 0.5], v = reihen.at(-1); if (v && v[2] === r[0] && v[3] === r[1]) v[1] = i + 0.5; else reihen.push([i - 0.5, i + 0.5, ...r]); }
  const verdeckt = (i, j) => reihen.map(([a, b, c, d]) => step(a, i).mul(step(i, b)).mul(step(c, j)).mul(step(j, d))).reduce((a, b) => a.add(b));
  const lichtArt = kopf => Fn(([p, n, glanz]) => {
    const s = indirekt(p, n).mul(L.indirekt).add(L.grund).mul(mix(1, smoothstep(-0.7, 0.8, steg(p.xz)).mul(0.88).add(0.12), smoothstep(stegY + 0.02, stegY - 0.05, p.y).mul(L.stegschatten))).toVar(), ix = floor(p.x.sub(x0).div(A)), iz = floor(p.z.sub(z0).div(A)), blick = cameraPosition.sub(p).normalize().toVar(), ecken = [];
    for (const a of [0, 1]) for (const b of [0, 1]) { const i = ix.add(a), j = iz.add(b), c = vec2(i.mul(A).add(x0), j.mul(A).add(z0)).toVar(), da = step(-0.5, i).mul(step(i, M.quer - 0.5)).mul(step(-0.5, j)).mul(step(j, M.laengs - 0.5)); ecken.push([c, da.toVar(), i, j]); }
    If(p.x.lessThan(saeuleX(7)).and(p.z.lessThan(saeuleZ(11))), () => { for (const [, da, i, j] of ecken) da.mulAssign(verdeckt(i, j).oneMinus()); });   // hinter der Trennmauer brennt nichts
    const lampen = (l, farbe, nah) => {   // nah = Medusa-Ecke: dort stehen die Wasserlampen weiter außen und die Blöcke werfen Schatten; überall sonst die schnelle Rechnung
      const e4 = ecken.map(([c, da]) => { if (!nah) return [c, da, null, float(SCHATTEN_R)]; const im = istM(c).toVar(); return [c, da, im, kopf ? float(SCHATTEN_R) : mix(float(SCHATTEN_R), float(ML.radius), im.mul(step(p.y, ML.bis))).toVar()]; });
      for (const [c, da, im] of e4) {
        const g = abs(p.xz.sub(c)), w = smoothstep(FENSTER[1], FENSTER[0], g.x).max(step(-x0, abs(p.x))).mul(smoothstep(FENSTER[1], FENSTER[0], g.y).max(step(-z0, abs(p.z)))).mul(da).toVar();   // vor den Außenwänden gibt es keine Nachbarsäule, dort nicht ausblenden
        for (const v of [-1, 1]) {
          const ab = nah ? mix(float(l.ab), float(ML.ab), im) : float(l.ab), ort = vec3(c.x.add(ab.mul(v)), l.y, c.y.add(ab.mul(v))), d = ort.sub(p).toVar(), q = dot(d, d).toVar(), r = d.div(q.sqrt()).toVar(), kegel = smoothstep(l.rand, l.voll, dot(r, vec3(v * l.achse[0], l.achse[1], v * l.achse[2])).negate());
          const e = (l === LAMPEN.oben ? w.mul(smoothstep(l.y, l.y + 0.45, p.y)) : w).mul(kegel).div(q.add(WEICH)).toVar(), nl = max(dot(n, r), 0).toVar();
          If(e.mul(nl).greaterThan(0.0005), () => {
            const dx = d.xz, dd = dot(dx, dx).add(1e-6), sch = float(1).toVar();
            for (const [k, , , R] of e4) { const o = k.sub(p.xz), t = clamp(dot(o, dx).div(dd), 0, 1).toVar(), ab = length(dx.mul(t).sub(o)), weit = t.mul(0.05).add(0.012); sch.mulAssign(smoothstep(R.sub(weit), R.add(weit), ab)); }
            if (l === LAMPEN.unten) If(p.y.greaterThan(stegY + 0.04), () => { const t = clamp(p.y.sub(stegY).div(p.y.sub(l.y).max(0.01)), 0, 1); sch.mulAssign(mix(1, smoothstep(-0.05, 0.05, steg(p.xz.add(dx.mul(t)))), L.stegschatten)); });   // der Steg hält das Licht der Wasserlampen auf
            const hh = r.add(blick).normalize(), gl = pow(max(dot(n, hh), 0), 48).mul(glanz).mul(2.2); s.addAssign(farbe.mul(e).mul(nl).mul(sch).mul(gl.add(1)));
          });
        }
      }
    };
    if (kopf) lampen(LAMPEN.unten, L.unten, true); else If(p.z.lessThan(saeuleZ(1)).and(p.x.lessThan(saeuleX(5))), () => lampen(LAMPEN.unten, L.unten, true)).Else(() => lampen(LAMPEN.unten, L.unten, false)); If(p.y.greaterThan(LAMPEN.oben.y), () => lampen(LAMPEN.oben, L.oben, false));
    const t = M.treppe.gang, d = vec3((t.x0 + t.x1) / 2, OBEN_Y + 2.1, GANG_ENDE - 0.5).sub(p), q = dot(d, d);   // Lampe im Treppengang
    s.addAssign(vec3(1, 0.74, 0.46).mul(max(dot(n, d.div(q.sqrt())), 0)).mul(1.1).div(q.add(0.6)).mul(smoothstep(WAND_Z - 0.3, WAND_Z + 0.1, p.z)));
    // Strahler über dem Becken; Schatten von Block, Aufsatz und Säule
    If(p.x.lessThan(1).and(p.z.lessThan(-56)), () => {
      for (const L0 of STRAHLER) {
        const d = vec3(...L0.ort).sub(p).toVar(), q = dot(d, d).toVar(), r = d.div(q.sqrt()).toVar(), e = smoothstep(0.84, 0.955, dot(r, vec3(...L0.achse)).negate()).mul(L0.k).div(q.add(0.3)).toVar(), nl = max(dot(n, r), 0).toVar();
        If(e.mul(nl).greaterThan(0.00005), () => {
          const sch = float(1).toVar(), dx = d.xz, dd = dot(dx, dx).add(1e-6);
          for (const m of M.medusa) {
            const o = vec2(saeuleX(m.i), saeuleZ(m.j)).sub(p.xz), t = clamp(dot(o, dx).div(dd), 0, 1).toVar(), ab = length(dx.mul(t).sub(o)), y = p.y.add(d.y.mul(t)), R = mix(float(0.36), float(0.6), step(y, 2.6)), w = t.mul(0.05).add(0.02);
            if (kopf) { sch.mulAssign(mix(1, smoothstep(R.sub(w), R.add(w), ab), step(0.75, length(o)).mul(step(p.y, 1.42)))); continue; }   // auf dem Kopf selbst nur der Schatten des Aufsatzes
            sch.mulAssign(smoothstep(R.sub(w), R.add(w), ab));
            const ba = abs(dx).max(1e-4).mul(sign(dx).add(0.001).sign()), k1 = o.sub(0.97).div(ba), k2 = o.add(0.97).div(ba), von = max(max(min(k1.x, k2.x), min(k1.y, k2.y)), 0), bis = min(min(max(k1.x, k2.x), max(k1.y, k2.y)), float(1.38).sub(p.y).div(d.y.max(0.01)));
            sch.mulAssign(smoothstep(0.03, -0.004, bis.sub(von)));
          }
          const gl = pow(max(dot(n, r.add(blick).normalize()), 0), 40).mul(glanz).mul(1.2); s.addAssign(L.medusa.mul(e).mul(nl).mul(sch).mul(gl.add(1)));
        });
      }
      const mitte = p.sub(vec3(-9.6, 0.6, -64.8)).div(vec3(6.5, 5, 4.5)); s.addAssign(L.medusa.mul(0.0014).mul(max(dot(mitte, mitte).oneMinus(), 0)));   // was der helle Boden zurückwirft, geschätzt
    });
    return s;
  }), licht = lichtArt(false), lichtKopf = lichtArt(true);
  const lies = (n, p) => { const q = p.div(GROESSE[n]), a = texture(T[n + '-f'], q).rgb.toVar(), b = texture(T[n + '-n'], q).toVar(); return { f: a, n: b.xy.mul(2).sub(1), rauh: b.z, h: b.w }; }, fleck = p => texture(T.fleck, p).toVar();
  // Relief: kippt die Flächenrichtung; die Richtungen der Kachel kommen aus den Ableitungen von Ort und Koordinate
  const relief = Fn(([p, N, u, xy]) => {
    const a = p.dFdx(), b = p.dFdy(), s = u.dFdx(), t = u.dFdy(), d = s.x.mul(t.y).sub(t.x.mul(s.y)), v = sign(d), A = a.mul(t.y).sub(b.mul(s.y)).mul(v), B = b.mul(s.x).sub(a.mul(t.x)).mul(v), eins = q => q.div(max(length(q), 1e-9));
    return eins(N.add(eins(A).mul(xy.x)).add(eins(B).mul(xy.y)));
  });
  // Flimmern: Lampenlicht, das vom bewegten Wasser auf den Stein zurückgeworfen wird; nur nah über dem Wasser und nah am Betrachter
  const schimmer = Fn(() => {
    const p = positionWorld, k = smoothstep(2.6, 0.35, p.y).mul(smoothstep(22, 8, length(cameraPosition.sub(p)))).toVar(), r = float(1).toVar();
    If(k.greaterThan(0.01), () => { const q = vec2(p.x.add(p.z.mul(0.73)).div(3.1), p.y.add(p.x.mul(0.62)).sub(p.z.mul(0.85)).div(4.6)), a = texture(T.fleck, q.add(vec2(time.mul(0.011), time.mul(-0.017)))).level(1).x, b = texture(T.fleck, q.mul(1.37).add(vec2(time.mul(-0.014), time.mul(-0.009)))).level(1).w, l = abs(a.sub(b)); r.assign(smoothstep(0.13, 0, l).mul(0.42).sub(0.1).mul(k).mul(L.flimmern).add(1)); });
    return r;
  });
  const S = {}, P = positionWorld, U = uv(), zufall = varying(hash(instanceIndex)), zufall2 = varying(hash(instanceIndex.add(7919))), versatz = vec2(zufall, zufall2).mul(7);   // jedes Bauteil zeigt einen anderen Ausschnitt
  const ton = (r, g, b) => vec3(r, g, b), stufe = smoothstep;
  // Wasserrand: unten nass und dunkel, darüber ein heller Kalksaum; die Grenze ist unregelmäßig
  const neu = (name, farbe, o = {}) => {
    const { u = U, xy = null, N = normalWorld, L: li = licht, glanz = 0, rand = float(0.5), kalk = 0, plus = null, wellen = false, ...rest } = o, m = S[name] = new THREE.MeshBasicNodeMaterial(rest), h = P.y.add(rand.sub(0.5).mul(0.5)), nass = stufe(0.85, 0.36, h), saum = stufe(0.72, 0.86, h).mul(stufe(1.12, 0.9, h));
    const f = mix(vec3(farbe), ton(0.72, 0.66, 0.55), saum.mul(kalk)).mul(mix(1, 0.5, nass)); let hell = li(P, xy ? relief(P, N, u, xy) : N, nass.mul(1.3).add(glanz)); if (wellen) hell = hell.mul(schimmer()); m.colorNode = f.mul(plus ? hell.add(plus) : hell); m.name = name; return m;
  };
  const gross = fleck(vec2(P.x.add(P.y.mul(0.31)), P.z.add(P.y.mul(0.47))).div(9.7));   // Flecken über die ganze Halle, gegen Wiederholung
  const mauer = (name, u, staerke) => { const z = lies('ziegel', u), nass = stufe(0.52, 0.72, gross.w).mul(0.8); neu(name, z.f.mul(mix(0.72, 1.22, gross.x)).mul(mix(1, 0.62, nass)), { u, xy: z.n.mul(staerke), glanz: nass.mul(0.5), rand: gross.y }); };
  mauer('gewoelbe', U.add(versatz), 1.5); mauer('gurt', U.add(versatz), 1.4); mauer('ziegel', U.add(versatz), 1);
  {   // ummauerte Säulen: flache Ziegel, dazwischen Bänder aus hellem Stein, Kalkläufer unter den Bändern
    const z = lies('ziegel', U.mul(vec2(1, 1.25))), s = lies('marmor', U.mul(0.8)), a = fleck(U.div(3.3)), h = P.y.sub(M.pfeiler.sockel).add(a.x.sub(0.5).mul(0.05)), t = fract(h.div(1.42)).mul(1.42), band = stufe(1.2, 1.215, t).mul(stufe(1.42, 1.405, t)), kante = stufe(1.18, 1.2, t).mul(band.oneMinus()), kalk = stufe(0.55, 0.8, fleck(vec2(U.x.div(1.6), U.y.div(7))).z).mul(stufe(0.5, 1.2, t));
    neu('mauer', mix(z.f.mul(ton(0.95, 0.84, 0.76)).mul(mix(0.75, 1.15, a.w)), s.f.mul(ton(0.72, 0.64, 0.55)), band).mul(mix(1, 0.6, kante)).mul(kalk.mul(0.35).add(1)), { xy: mix(z.n.mul(1.6), s.n, band), rand: a.y, kalk: 0.4, wellen: true });
  }
  {   // Außenwand: bis zum Bogenanfang verputzt, stellenweise abgeplatzt, darüber Ziegel
    const p = lies('putz', U), z = lies('ziegel', U), a = fleck(U.div(11.3)), b = fleck(U.div(2.7)), s = a.x.mul(0.6).add(b.x.mul(0.4)).add(stufe(M.kaempfer - 0.5, M.kaempfer + 0.1, P.y).mul(0.6)).add(stufe(3, -2, P.x).mul(stufe(-58, -61, P.z)).mul(0.5)).toVar(), frei = stufe(0.655, 0.668, s), kante = stufe(0.632, 0.655, s).mul(stufe(0.69, 0.668, s)), lauf = fleck(vec2(U.x.div(6.1), U.y.div(9))).z;
    let f = p.f.mul(mix(0.68, 1.18, a.w)).mul(mix(1, 0.74, stufe(0.55, 0.85, lauf))); f = mix(f, z.f.mul(0.9), frei).mul(mix(1, 0.8, kante)); neu('wand', f, { xy: mix(p.n, z.n, frei), glanz: stufe(0.5, 0.8, lauf).mul(0.7), rand: b.x, kalk: 0.5 });
  }
  {   // Trennmauer: Bruchstein mit dunklen Fugen, stellenweise alter Mörtel darüber
    const s = lies('bruchstein', U), z = lies('putz', U), a = fleck(U.div(8.7).add(0.21)), b = fleck(U.div(2.3)), t = a.x.mul(0.55).add(b.x.mul(0.45)), hier = stufe(-50, -54, P.z).toVar(), rand0 = b.x.sub(0.5).mul(0.7).add(6.15), oben = stufe(rand0, rand0.add(0.06), P.y).mul(hier), glatt = hier.mul(oben.oneMinus()), putz = max(stufe(0.58, 0.70, t).mul(0.7), glatt), lauf = fleck(vec2(U.x.div(5.3), U.y.div(9))).z;
    neu('bruchstein', mix(s.f.mul(mix(0.75, 1.2, a.w)), dot(z.f, vec3(0.4, 0.4, 0.2)).mul(mix(ton(1, 0.88, 0.7), ton(1.05, 0.98, 0.84).mul(mix(0.75, 1.15, a.w)), hier)), putz).mul(mix(1, 0.4, oben)).mul(mix(1, 1.25, glatt)).mul(mix(1, 0.72, hier.mul(stufe(1.75, 1.6, P.y.add(b.w.mul(0.5)))))).mul(mix(1, mix(0.62, 0.85, hier), stufe(0.5, 0.8, lauf))), { xy: mix(s.n.mul(mix(0.6, 1.15, b.w)), z.n, putz), glanz: stufe(0.5, 0.8, lauf).mul(0.6), rand: b.x, kalk: 0.5 });
  }
  const bildhauer = (n, q) => { const b = texture(T[n], q).toVar(); return { n: b.xy.mul(2).sub(1).mul(3), tief: b.z, licht: b.w }; };   // Relief aus werkzeug/kapitelle.py: Neigung, Offenheit, Licht von unten
  // Lichtleiste am Treppengeländer: eine Linie an der offenen Seite
  const td = P.z.sub(M.treppe.z0 + 0.07), stufenlicht = vec3(L.led).mul(float(LED_Y).div(td.mul(td).add(LED_Y * LED_Y + 0.02))).mul(0.7).mul(mix(0.35, 1, stufe(0.4, 0.8, normalWorld.y))).mul(stufe(WAND_Z, WAND_Z - 0.1, P.z)).mul(1.3);
  const marmor = (name, u, o = {}) => {   // o.hoch: Säulenschaft mit Läufern, Kruste und Grün
    const m = lies(o.hoch ? 'schaft' : 'marmor', u), a = fleck(u.div(3.1).add(0.37)), blank = m.rauh.oneMinus(); let f = m.f.mul(mix(0.84, 1.14, a.x)), gl = blank.mul(0.5), xyRau = null, wo = null;
    if (o.hoch) { const l = fleck(vec2(u.x.div(2.4), u.y.div(7)).add(zufall)), dunkel = stufe(0.55, 0.8, l.z), alt = stufe(1.7, 1.9, P.y.add(zufall.mul(0.5)).add(a.y.mul(0.2))).mul(stufe(2.25, 1.95, P.y.add(zufall.mul(0.5)).add(a.y.mul(0.2)))); f = f.mul(mix(1, 0.88, dunkel)).mul(mix(1, 0.88, alt)); gl = gl.add(dunkel.mul(0.8)); f = mix(f, ton(0.85, 0.8, 0.7), stufe(0.62, 0.85, l.w).mul(0.12));
      const fy = P.y.sub(zufall2.mul(2.6).add(2.1)).add(a.y.sub(0.5).mul(0.03)), da = step(0.35, zufall); f = f.mul(mix(1, 0.4, stufe(0.012, 0.004, abs(fy)).mul(da))).mul(mix(1, zufall.mul(0.3).add(0.78), step(0, fy).mul(da)));   // aus zwei Trommeln: Fuge und etwas anderer Stein darüber
      f = mix(f, ton(0.3, 0.17, 0.08), stufe(0.5, 0.8, l.z).mul(stufe(0.25, 0.8, a.w)).mul(0.1)); }
    if (o.rau) { const r1 = texture(T['rau-n'], u.div(1.2)), r2 = texture(T['rau-n'], vec2(u.x.div(2.4), u.y.div(2.9)).add(0.31)), r = mix(r1, r2, stufe(0.4, 0.6, fleck(u.div(2.4).add(0.6)).z)).toVar();   /* kleine und große Löcher wechseln sich ab */ wo = stufe(0.36, 0.6, fleck(vec2(u.x.div(2.4), u.y.div(4.3)).add(zufall2)).x.mul(0.7).add(a.y.mul(0.3))); xyRau = r.xy.mul(2).sub(1).mul(mix(0.18, 1.7, wo)); f = f.mul(mix(1, mix(0.66, 1.08, r.w), wo.mul(0.9).add(0.1))).mul(mix(ton(1, 0.98, 0.95), ton(0.9, 0.86, 0.8), wo)); gl = gl.mul(mix(1, 0.4, wo)); }   // stellenweise verwittert, dazwischen noch glatt
    const gruen = stufe(0.52, 0.7, a.w.add(zufall2.mul(0.14))).mul(stufe(2.9, 0.5, P.y)); f = mix(f, ton(0.17, 0.2, 0.07).mul(m.h.mul(0.8).add(0.5)), gruen.mul(0.6));
    let xy = m.n.mul(o.staerke ?? 1); if (xyRau) xy = xy.add(xyRau);
    if (o.relief) { const r = o.relief; xy = xy.mul(0.3).add(r.n); f = mix(f.mul(ton(0.72, 0.6, 0.46)), f, stufe(0.3, 0.8, r.tief)).mul(mix(0.2, 1.4, r.tief.mul(r.tief))).mul(mix(0.62, 1.15, r.licht)).mul(clamp(float(1).sub(r.n.y.mul(0.3)), 0.6, 1.4)).mul(o.traene ? 1.1 : 2); }
    if (o.traene) { const w = fleck(vec2(U.x.div(1.7), P.y.div(5))), g = stufe(0.3, 0.62, w.z.mul(0.6).add(a.w.mul(0.4))); f = mix(f, ton(0.16, 0.22, 0.075).mul(m.h.mul(0.6).add(0.6)), g.mul(0.62)); gl = gl.add(0.8).add(g.mul(0.5)); const l = length(vec2(U.x.sub(o.traene[0]).mul(0.94), P.y.sub(o.traene[1]))); f = f.mul(mix(0.12, 1, stufe(0.018, 0.034, l))); }   // grün und nass; das Loch, in das Besucher den Daumen stecken
    neu(name, f, { u, xy, glanz: gl, rand: a.y, kalk: 0.55, wellen: name !== 'kapitell' && name !== 'stufe', plus: name === 'stufe' ? stufenlicht : null, ...(o.seite ? { side: THREE.DoubleSide } : {}) });
  };
  marmor('saeule', vec2(U.x, P.y).add(versatz), { hoch: true }); marmor('saeulerau', vec2(U.x, P.y).add(versatz), { hoch: true, rau: true }); marmor('marmor', U.add(versatz)); marmor('kapitell', vec2(U.x.mul(0.6), U.y.mul(4.4)).add(versatz), { seite: true, relief: bildhauer('kapitell-n', U) });
  marmor('traene', vec2(U.x, P.y), { relief: bildhauer('traene-n', vec2(U.x.div(0.6), P.y.div(0.42))), traene: [0.6, 1.95] }); marmor('stufe', U.mul(1.3).add(1.1), { staerke: 0.8 });
  for (const m of M.medusa) {   // echte Scans: Farbe und Relief aus dem Scan, feine Körnung vom Marmor
    const c = texture(T['medusa-' + m.datei + '-f'], U).rgb.toVar(), N0 = texture(T['medusa-' + m.datei + '-n'], U).rgb.mul(2).sub(1).normalize().toVar(), [cd, sd0] = [Math.cos(m.dreh), Math.sin(m.dreh)], N = vec3(N0.x.mul(cd).add(N0.z.mul(sd0)), N0.y, N0.z.mul(cd).sub(N0.x.mul(sd0))).toVar(), u = U.mul(5.2), k = lies('marmor', u), a = fleck(vec2(P.x.add(P.z), P.y).div(2.9)), gruen = stufe(0.42, 0.7, a.w).mul(stufe(1.3, 0.35, P.y));
    neu('medusa-' + m.datei, mix(c.mul(ton(0.95, 0.88, 0.8)).mul(mix(0.78, 1.12, k.h)), ton(0.17, 0.2, 0.07), gruen.mul(0.45)), { u, xy: k.n.mul(0.45), N, L: lichtKopf, glanz: k.rauh.oneMinus().mul(0.5), rand: a.y, kalk: 0.4, wellen: true });
  }
  { const b = lies('boden', U), schlamm = stufe(0.5, 0.75, gross.w); neu('boden', mix(b.f.mul(mix(0.75, 1.25, gross.x)).mul(1.1), ton(0.20, 0.15, 0.09), schlamm.mul(0.55)).mul(mix(1, 1.9, smoothstep(3, -3, P.x).mul(smoothstep(-60, -63, P.z)))), { xy: b.n.mul(schlamm.mul(0.5).oneMinus()) }); }
  { const r = fleck(P.xz.add(P.y).div(0.9)), q = fleck(P.xz.div(3.7)), fuge = min(abs(fract(P.x.div(1.2)).sub(0.5)), abs(fract(P.z.div(1.2)).sub(0.5))).mul(1.2);
    // Licht der Leiste: zwei leuchtende Linien an den Rändern, je weiter weg, desto flacher trifft es auf
    const ab = steg(P.xz).negate().max(0.02), linie = d => float(LED_Y).div(d.mul(d).add(LED_Y * LED_Y + 0.02)), leiste = vec3(L.led).mul(linie(ab.sub(0.07).abs()).add(linie(ab.sub(2.33)))), boden = leiste.mul(stufe(0.5, 0.9, normalWorld.y)).mul(stufe(M.steg.y - 0.03, M.steg.y - 0.01, P.y));
    const amGelaender = vec3(L.led).mul(1.6).mul(stufe(M.steg.y - 0.02, M.steg.y + 0.02, P.y)).div(P.y.sub(M.steg.y + LED_Y).abs().mul(9).add(1)).mul(stufe(M.steg.y + 1.2, M.steg.y + 0.9, P.y));
    // Gitterrost: helle Stege, dunkle Löcher, Rahmen je 1,20 x 0,60 m (B: Tekins Fotos); weit weg nur noch der Mittelwert
    const fern = length(P.xz.dFdx()).max(length(P.xz.dFdy())), netz = v => stufe(fern.mul(0.8).add(0.0035), float(0.0025), abs(fract(v.div(0.034)).sub(0.5)).mul(0.034)), masche = max(netz(P.x), netz(P.z)), sicht = stufe(0.02, 0.004, fern), linieB = (v, s) => stufe(fern.add(0.02), fern.negate().add(0.016), abs(fract(v.div(s)).sub(0.5)).mul(s)), rahmen = max(linieB(P.x, 1.2), linieB(P.z, 0.6)), gitterrost = mix(float(0.72), mix(0.1, 1.4, masche), sicht), amBecken = stufe(RUNDGANG.x0 - 1, RUNDGANG.x0, P.x).mul(stufe(RUNDGANG.x1 + 2, RUNDGANG.x1, P.x)).mul(stufe(-62, -62.8, P.z));
    neu('rost', ton(0.23, 0.225, 0.215).mul(mix(0.75, 1.2, q.x)).mul(mix(0.85, 1.15, r.y)).mul(mix(gitterrost, float(1.15), rahmen)).mul(mix(1, 0.5, stufe(0.005, 0.002, fuge))), { glanz: q.w.mul(1.2).add(0.4), plus: boden.mul(amBecken.mul(0.8).oneMinus()) });
    neu('stahl', ton(0.07, 0.07, 0.075).mul(mix(0.7, 1.3, r.x)), { glanz: 1, plus: amGelaender }); neu('eisen', mix(ton(0.10, 0.09, 0.085), ton(0.2, 0.085, 0.035), stufe(0.45, 0.65, r.x)).mul(mix(0.7, 1.3, r.y)), { glanz: 0.35 }); neu('edelstahl', ton(0.3, 0.29, 0.275).mul(mix(0.75, 1.1, r.x)), { glanz: 2 }); neu('rostband', mix(ton(0.21, 0.115, 0.055), ton(0.12, 0.075, 0.045), stufe(0.35, 0.65, r.x)).mul(mix(0.75, 1.25, r.y))); const tx = P.x.div(0.145), ty = P.y.sub(OBEN_Y), brett = floor(tx), spalt = stufe(0.05, 0.02, abs(fract(tx).sub(0.5)).sub(0.5).abs()), maser = fleck(vec2(P.x.div(0.16).add(brett.mul(0.37)), P.y.div(2.6).add(brett.mul(0.61)))), band = stufe(0.045, 0.04, abs(ty.sub(0.45))).add(stufe(0.045, 0.04, abs(ty.sub(1.75))));   // Bretter mit zwei Eisenbändern
    neu('tuer', mix(ton(0.17, 0.11, 0.07).mul(mix(0.55, 1.4, maser.z)).mul(hash(brett.add(90)).mul(0.4).add(0.8)).mul(mix(1, 0.15, spalt)), ton(0.05, 0.047, 0.045).mul(mix(0.7, 1.3, r.x)), band.min(1)), { glanz: band.mul(0.8) }); }
  S.led = new THREE.MeshBasicNodeMaterial(); S.led.colorNode = vec3(L.led).mul(1.5);
  neu('muenze', ton(0.62, 0.56, 0.44), { glanz: 3 }); S.strahlerglas = new THREE.MeshBasicNodeMaterial(); S.strahlerglas.colorNode = vec3(L.medusa).mul(0.55);
  S.lampe = new THREE.MeshBasicNodeMaterial(); S.lampe.colorNode = mix(vec3(0.05, 0.042, 0.033).mul(normalWorld.y.mul(0.5).add(0.7)), vec3(L.unten).mul(6), step(0.6, normalWorld.y).mul(step(length(positionGeometry.xz), 0.0465)));
  S.wasser = new THREE.MeshBasicNodeMaterial({ transparent: true });   // fertig in wasser.js
  return S;
}
