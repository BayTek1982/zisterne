// Alle Geräusche werden selbst erzeugt (keine Tondateien): Tropfen mit langem Hall, Schritte auf Stahl und Stein, leises Glucksen, tiefer Raumton.
import { M, WAND_X, WAND_Z, GANG_ENDE, FLAECHEN, aufFlaeche, saeuleX, saeuleZ, istPfeiler, hinterMauer, zufall } from './masse.js';
import { gefallen } from './tropfen.js';

export const RATE = 48000;
// Nachhall in Sekunden je Tonhöhe. Nicht gemessen: nach Sabine geschätzt aus rund 75.000 m³ und rund 27.000 m² Stein, Putz und Wasser; hohe Töne schluckt die Luft.
export const HALL = [[180, 7.6], [500, 7.0], [1200, 6.2], [2800, 4.6], [6000, 2.6], [20000, 1.2]];
export function hallRechnen(rate = RATE, dauer = 7.5) {
  const n = rate * dauer | 0, zz = zufall(4711), kan = [];
  for (let k = 0; k < 2; k++) {
    const d = new Float32Array(n), lp = new Float64Array(HALL.length), lq = new Float64Array(HALL.length), a = HALL.map(([f]) => 1 - Math.exp(-2 * Math.PI * Math.min(f, rate * 0.45) / rate)), g = new Float64Array(HALL.length).fill(1), ab = HALL.map(([, t]) => Math.exp(-6.908 / (t * rate)));
    for (let i = 0; i < n; i++) {
      const r = zz() * 2 - 1, s = i / rate; let vorher = 0, sum = 0;
      for (let b = 0; b < lp.length; b++) { lp[b] += (r - lp[b]) * a[b]; lq[b] += (lp[b] - lq[b]) * a[b]; sum += (lq[b] - vorher) * g[b]; vorher = lq[b]; g[b] *= ab[b]; }
      d[i] = s < 0.008 ? 0 : sum * (0.35 + 0.65 * Math.min(1, s / 0.09)) * Math.min(1, (dauer - s) / 0.4);   // der Säulenwald streut: der Hall schwillt kurz an
    }
    for (const e of [0.011, 0.017, 0.024, 0.033, 0.047, 0.061, 0.083]) d[(e + zz() * 0.004) * rate | 0] += 0.8 * (1 - e * 7);   // Wasser, Säulen, Gewölbe
    kan.push(d);
  } return kan;
}
const klemm = (v, a, b) => Math.max(a, Math.min(b, v));

export class Ton {
  constructor(ctx = null, hall = hallRechnen()) { this.fertig = false; this.stumm = false; this.vorgabe = ctx; this.hallDaten = hall; this.weg = 0; this.bein = 1; this.zeit = null; this.zaehler = { tropfen: 0, schritte: 0 }; }
  start() {
    if (this.fertig) { this.ctx.resume?.(); return; }
    const c = this.ctx = this.vorgabe ?? new AudioContext({ sampleRate: RATE }), z = this.z = Math.random;
    this.haupt = c.createGain(); this.haupt.gain.value = 0.8; const grenze = c.createDynamicsCompressor(); grenze.threshold.value = -9; grenze.ratio.value = 6; this.haupt.connect(grenze).connect(c.destination);
    const h = c.createBuffer(2, this.hallDaten[0].length, RATE); this.hallDaten.forEach((d, k) => h.copyToChannel(d, k));
    const faltung = c.createConvolver(); faltung.buffer = h; this.hall = c.createBiquadFilter(); this.hall.type = 'highpass'; this.hall.frequency.value = 190; this.hall.Q.value = 0.6; this.hall.connect(faltung);   // sonst dröhnen die Schritte
     this.hallAus = c.createGain(); this.hallAus.gain.value = 1; faltung.connect(this.hallAus).connect(this.haupt);
    const r = this.rausch = c.createBuffer(1, RATE * 7, RATE), d = r.getChannelData(0), naht = RATE * 0.4 | 0; for (let i = 0; i < d.length; i++) d[i] = z() * 2 - 1;
    for (let i = 0; i < naht; i++) { const a = i / naht; d[i] = d[i] * Math.sqrt(a) + d[d.length - naht + i] * Math.sqrt(1 - a); }   // ohne hörbare Naht wiederholen
    // Raumton: sehr tiefes, langsam schwankendes Rauschen links und rechts, dazu ein Hauch Luft
    this.raum = [[90, -0.6, 0.085, 0.6], [115, 0.6, 0.075, 0.75], [420, 0.1, 0.004, 1]].map(([f, pan, laut, tempo], i) => {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), o = c.createOscillator(), og = c.createGain();
      s.buffer = r; s.loop = true; s.loopEnd = 6.6; s.playbackRate.value = tempo; b.type = 'lowpass'; b.frequency.value = f; g.gain.value = laut; p.pan.value = pan; o.frequency.value = 0.05 + i * 0.021; og.gain.value = laut * 0.35; o.connect(og).connect(g.gain); o.start();
      s.connect(b).connect(g).connect(p).connect(this.haupt); s.start(0, z() * 5); return { g, laut };
    });
    this.glucksUhr = 4; this.fertig = true;
  }
  // Ort in der Halle -> Lautstärke, Richtung und Hallanteil. Der Hall ist überall fast gleich laut, der direkte Schall wird mit dem Abstand leiser.
  ziel(x, y, z, laut, hall) {
    const c = this.ctx, l = this.hoerer, dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, y - l.y, dz), q = Math.cos(l.gier) * dx - Math.sin(l.gier) * dz, e = c.createGain(), g = c.createGain(), t = c.createBiquadFilter(), p = c.createStereoPanner(), w = c.createGain();
    g.gain.value = laut / (0.6 + d * 0.4); w.gain.value = laut * hall / (1 + d * 0.03); t.type = 'lowpass'; t.frequency.value = Math.max(2500, 16000 - d * 400); p.pan.value = klemm(q / (d + 0.6), -0.9, 0.9);
    e.connect(g).connect(t).connect(p).connect(this.haupt); e.connect(w).connect(this.hall); return e;
  }
  stoss(zu, t, dauer, typ, f, q, laut, anstieg = 0.002) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.rausch; b.type = typ; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + anstieg); g.gain.exponentialRampToValueAtTime(0.0002, t + dauer); s.connect(b).connect(g).connect(zu); s.start(t, this.z() * 6, dauer + 0.05); }
  klang(zu, t, f0, f1, dauer, laut, anstieg = 0.003) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dauer); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + anstieg); g.gain.exponentialRampToValueAtTime(0.0002, t + dauer); o.connect(g).connect(zu); o.start(t); o.stop(t + dauer + 0.02); }
  // Tropfen k aus tropfen.js; grund: wasser, stahl oder stein
  tropfen(k, grund = worauf(k.x, k.z)) {
    if (!grund) return; const z = this.z, d = Math.hypot(k.x - this.hoerer.x, k.z - this.hoerer.z), t = this.ctx.currentTime + 0.01 + d / 343, s = 0.3 + 0.7 * k.stark; this.zaehler.tropfen++;
    if (grund === 'wasser') { const e = this.ziel(k.x, M.wasser, k.z, 2.0 * s, 0.45), f = 1500 - 850 * k.stark + z() * 350; this.stoss(e, t, 0.014, 'highpass', 3200, 0.5, 0.16); this.klang(e, t + 0.016, f, f * 1.7, 0.06 + z() * 0.04, 0.6); if (k.stark > 0.55) this.klang(e, t + 0.085 + z() * 0.03, f * 1.35, f * 2.1, 0.045, 0.22); }   // Aufschlag, dann die Luftblase
    else if (grund === 'stahl') { const e = this.ziel(k.x, M.steg.y, k.z, 1.5 * s, 0.4), f = 900 + z() * 500; this.stoss(e, t, 0.012, 'highpass', 2500, 0.6, 0.35); for (const [q, l, u] of [[1, 0.3, 0.09], [2.3, 0.16, 0.06], [4.2, 0.08, 0.03]]) this.klang(e, t, f * q, f * q * 0.996, u, l, 0.001); }
    else { const e = this.ziel(k.x, 0.5, k.z, 2.6 * s, 0.4); this.stoss(e, t, 0.02, 'bandpass', 2600 + z() * 900, 1.2, 0.8); this.stoss(e, t, 0.035, 'bandpass', 900, 1, 0.35); }
  }
  glucksen() { const z = this.z, w = z() * 2 * Math.PI, e = this.ziel(this.hoerer.x + Math.cos(w) * 3.5, M.wasser, this.hoerer.z + Math.sin(w) * 3.5, 0.2, 0.4); let t = this.ctx.currentTime + 0.02; for (let i = 0, n = 2 + z() * 3 | 0; i < n; i++) { const f = 260 + z() * 260; this.klang(e, t, f, f * 1.35, 0.09, 0.5, 0.02); t += 0.09 + z() * 0.2; } }   // Wasser schwappt am Steg
  schritt(grund, laut) {
    const z = this.z, c = this.ctx, e = c.createGain(), p = c.createStereoPanner(), w = c.createGain(), t = c.currentTime + 0.005; this.bein *= -1; this.zaehler.schritte++; p.pan.value = this.bein * 0.1; w.gain.value = 0.32; e.gain.value = laut * (grund === 'stahl' ? 3.0 : 3.6); e.connect(p).connect(this.haupt); e.connect(w).connect(this.hall);
    if (grund === 'stahl') {   // hohl unter dem Blech: dumpfer Schlag, kurze Eigentöne der Platte, Absatz auf Riffelblech
      const f = 172 * (0.93 + z() * 0.14); this.klang(e, t, 96 + z() * 12, 68, 0.13, 0.6); for (const [q, l, u] of [[1, 0.26, 0.2], [1.83, 0.15, 0.16], [3.07, 0.09, 0.12], [5.4, 0.045, 0.08], [8.7, 0.02, 0.05]]) this.klang(e, t, f * q, f * q * 0.997, u, l * (0.7 + z() * 0.6), 0.002);
      this.stoss(e, t, 0.035, 'bandpass', 1500 + z() * 500, 0.9, 0.36); this.stoss(e, t + 0.055 + z() * 0.015, 0.05, 'bandpass', 2600 + z() * 700, 0.8, 0.13);
      if (laut > 0.35 || z() < 0.12) for (let i = 0; i < 2; i++) this.klang(e, t + 0.02 + z() * 0.05, 2100 + z() * 900, 2090, 0.05, 0.035, 0.001);   // Geländer klirrt leise mit
    } else { this.klang(e, t, 120 + z() * 14, 62, 0.07, 0.5); this.stoss(e, t, 0.045, 'bandpass', 950 + z() * 300, 0.9, 0.5); this.stoss(e, t + 0.055 + z() * 0.015, 0.05, 'bandpass', 2200 + z() * 700, 0.8, 0.17); if (z() < 0.4) this.stoss(e, t + z() * 0.08, 0.02, 'highpass', 4200, 0.7, 0.07); }
  }
  bild(dt, zeit, l, laeuft) {   // jedes Bild; zeit = Uhr des Wassers
    if (!this.fertig) return; const vorher = this.zeit ?? zeit; this.zeit = zeit; this.hoerer = { x: l.x, y: l.y + l.auge, z: l.z, gier: l.gier }; const jetzt = this.ctx.currentTime;
    this.haupt.gain.setTargetAtTime(this.stumm || !laeuft ? 0 : 0.8, jetzt, 0.12); if (!laeuft) { this.weg = l.weg; return; }
    const drin = klemm((l.z - WAND_Z) / (GANG_ENDE - WAND_Z), 0, 1); this.hallAus.gain.setTargetAtTime(1 - 0.7 * drin, jetzt, 0.2);   // im Gang zur Tür wird die Halle leiser
    if (drin < 0.3) for (const k of gefallen(vorher, zeit, l.x, l.z, 35)) if (Math.hypot(k.x - l.x, k.z - l.z) < 10 || k.stark > 0.92) this.tropfen(k);   // ferne nur, wenn sie kräftig sind
    if ((this.glucksUhr -= dt) < 0) { this.glucksUhr = 7 + this.z() * 16; if (l.y < M.steg.y + 1.5) this.glucksen(); }
    if (l.weg < this.weg) this.weg = l.weg; const v = Math.hypot(l.vx, l.vz), grund = untergrund(l), seit = l.weg - this.weg;
    if (this.inLuft && l.amBoden) { this.schritt(grund, 0.5); this.weg = l.weg; } else if (l.amBoden && (v > 3 ? seit > 1.15 : seit > 0.4 && Math.floor(l.weg / 0.75 + 0.5) !== Math.floor(this.weg / 0.75 + 0.5))) { this.schritt(grund, l.auge < 1.3 ? 0.14 : v > 3 ? 0.42 : 0.27); this.weg = l.weg; }   // beim Gehen genau am tiefsten Punkt der Kopfbewegung
    this.inLuft = !l.amBoden;
  }
}
export const untergrund = l => l.z > WAND_Z || l.x < M.treppe.unten && l.z >= M.treppe.z0 - 0.5 && !FLAECHEN.some(f => f.name === 'Steg' && l.x >= f.x0 && l.x <= f.x1 && l.z >= f.z0 && l.z <= f.z1) ? 'stein' : 'stahl';
export function worauf(x, z) {   // worauf ein Tropfen fällt; '' = außerhalb der Halle
  if (Math.abs(x) > WAND_X - 0.3 || Math.abs(z) > WAND_Z - 0.3 || WAND_X - Math.abs(x) + WAND_Z - Math.abs(z) < M.ecke || hinterMauer(x, z)) return '';
  if (aufFlaeche(x, z)) return untergrund({ x, z });
  const i = klemm(Math.round(x / M.abstand + (M.quer - 1) / 2), 0, M.quer - 1), j = klemm(Math.round(z / M.abstand + (M.laengs - 1) / 2), 0, M.laengs - 1);
  return Math.max(Math.abs(x - saeuleX(i)), Math.abs(z - saeuleZ(j))) < (istPfeiler(i, j) ? M.pfeiler.halb : M.saeule.sockelA / 2) ? 'stein' : 'wasser';
}
