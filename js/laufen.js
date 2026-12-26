// Zu Fuß über Steg und Treppe: reine Rechnung ohne Bild, damit das Prüfskript sie direkt testen kann.
import { M, UMRISS, aufFlaeche, bodenhoehe, hindernisse } from './masse.js';

export class Laeufer {
  constructor() {
    Object.assign(this, { x: M.start.x, z: M.start.z, vy: 0, vx: 0, vz: 0, gier: M.start.gier, nick: M.start.nick, auge: M.auge, weg: 0, amBoden: true, beruehrt: '' });
    this.y = bodenhoehe(this.x, this.z); this.hindernisse = hindernisse();
  }
  // e: { vor, seite (je -1..1), rennen, ducken, springen }
  schritt(dt, e) { while (dt > 1e-6) { const d = Math.min(dt, 1 / 60); this.teil(d, e); dt -= d; } }
  teil(dt, e) {
    const tempo = e.ducken ? 0.9 : e.rennen ? 4.2 : 1.7, n = Math.hypot(e.vor, e.seite) || 1, k = Math.min(1, n) / n;
    const s = Math.sin(this.gier), c = Math.cos(this.gier);
    const zx = (-s * e.vor + c * e.seite) * k * tempo, zz = (-c * e.vor - s * e.seite) * k * tempo;
    const f = 1 - Math.exp(-dt * (this.amBoden ? 10 : 2));
    this.vx += (zx - this.vx) * f; this.vz += (zz - this.vz) * f;
    const ax = this.x, az = this.z;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.frei(); if (!aufFlaeche(this.x, this.z)) { this.x = ax; this.z = az; this.vx = this.vz = 0; }   // Sicherheitsnetz
    this.weg += Math.hypot(this.x - ax, this.z - az);
    const boden = bodenhoehe(this.x, this.z);
    if (this.amBoden && e.springen) { this.vy = 3.1; this.amBoden = false; }
    if (this.amBoden) { this.y = boden; this.vy = 0; }   // folgt der Treppe auch abwärts
    else { this.vy -= 9.81 * dt; this.y += this.vy * dt; if (this.y <= boden) { this.y = boden; this.vy = 0; this.amBoden = true; } }
    this.auge += ((e.ducken ? M.augeGeduckt : M.auge) - this.auge) * (1 - Math.exp(-dt * 9));
  }
  wegVon(x0, x1, z0, z1, name) {
    const r = M.radius, nx = Math.max(x0, Math.min(this.x, x1)), nz = Math.max(z0, Math.min(this.z, z1)), dx = this.x - nx, dz = this.z - nz, d = Math.hypot(dx, dz);
    if (d >= r) return;
    this.beruehrt = name;
    if (d > 1e-9) { this.x = nx + dx / d * r; this.z = nz + dz / d * r; return; }
    const w = [this.x - x0, x1 - this.x, this.z - z0, z1 - this.z], i = w.indexOf(Math.min(...w));
    if (i === 0) this.x = x0 - r; else if (i === 1) this.x = x1 + r; else if (i === 2) this.z = z0 - r; else this.z = z1 + r;
  }
  frei() {
    this.beruehrt = '';
    for (let runde = 0; runde < 3; runde++) {
      for (const h of this.hindernisse) this.wegVon(h.x0, h.x1, h.z0, h.z1, h.name);
      for (const u of UMRISS) this.wegVon(u.x0, u.x1, u.z0, u.z1, u.art);
    }
  }
}
