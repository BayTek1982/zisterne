import * as THREE from 'three';
import { vorbereiten } from './vorbereiten.js';
import { Fn, pass, vec2, vec3, vec4, mix, smoothstep, length, uniform, screenUV, screenCoordinate, time, interleavedGradientNoise } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { lichtStimmung, lichtLaden, texturenLaden, stoffeBauen, L } from './stoffe.js';
import { wasserAnlegen, W } from './wasser.js';
import { M, bodenhoehe } from './masse.js';
import { Bau } from './bau.js';
import { halleBauen } from './halle.js';
import { medusaLaden, medusaNetze } from './medusa.js';
import { Laeufer } from './laufen.js';
import { Ton } from './ton.js';
import { fallenAnlegen } from './fallen.js';

const el = id => document.getElementById(id);
const fehler = e => { console.error(e); el('meldung').textContent = 'Fehler: ' + (e.message || e); el('start').classList.remove('aus'); };
addEventListener('error', e => fehler(e.error || e)); addEventListener('unhandledrejection', e => { if (e.reason?.name !== 'SecurityError' && e.reason?.name !== 'WrongDocumentError') fehler(e.reason); });

const renderer = new THREE.WebGPURenderer({ antialias: false });
let tuerkis = false, schnell = matchMedia('(pointer: coarse)').matches; try { const s = localStorage.getItem('zisterne-schnell'); if (s) schnell = s === '1'; } catch { /* ohne Speicher geht es auch */ }
const schaerfe = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * (schnell ? 0.7 : 1)); renderer.setSize(innerWidth, innerHeight); }; schaerfe();   // Stufe „Schnell“ (Taste G): halb so viele Bildpunkte
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
document.body.prepend(renderer.domElement);
try { await renderer.init(); } catch (e) { throw new Error('Die Grafikkarte antwortet gerade nicht. Bitte die Seite neu laden (F5) oder den Browser neu starten.', { cause: e }); }
renderer.onDeviceLost = i => { renderer.setAnimationLoop(null); document.exitPointerLock(); fehler(new Error('Die Grafikkarte wurde zurückgesetzt. Bitte die Seite neu laden (F5). ' + (i?.message || ''))); };

const szene = new THREE.Scene(); szene.background = new THREE.Color(0x030201); szene.fog = new THREE.FogExp2(new THREE.Color(0.030, 0.0185, 0.010), 0.009);
const kamera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 220); kamera.rotation.order = 'YXZ';

const t0 = performance.now(), [gitter, texturen, koepfe] = await Promise.all([lichtLaden(), texturenLaden(), medusaLaden()]), materialien = stoffeBauen(gitter, texturen), bau = new Bau(); halleBauen(bau);
const halle = bau.netze(materialien); halle.add(...medusaNetze(koepfe, materialien)); szene.add(halle); wasserAnlegen(materialien, szene); const fallen = fallenAnlegen(szene);
let dreiecke = 0; halle.traverse(n => { if (n.isMesh) { dreiecke += n.geometry.index.count / 3 * (n.count ?? 1); n.updateMatrixWorld(); n.matrixAutoUpdate = false; } });
const bauzeit = performance.now() - t0;

// ---- Bildaufbau: Halle -> Leuchten -> Kamera (leichte Linse, dunkler Rand, Korn)
const belichtung = uniform(1.65), linse = uniform(1), pipeline = new THREE.RenderPipeline(renderer), grund = pass(szene, kamera, { samples: 4 }), farbig = grund.getTextureNode('output'), glanz = bloom(farbig, 0.22, 0.7, 1.3);
pipeline.outputNode = Fn(() => {
  const m = screenUV.sub(0.5), r2 = m.dot(m), k = linse.mul(0.05), o = m.mul(r2.mul(k).add(1).sub(k.mul(0.5))).add(0.5), saum = m.mul(r2).mul(linse.mul(0.0025));
  const f = vec3(farbig.sample(o.add(saum)).r, farbig.sample(o).g, farbig.sample(o.sub(saum)).b).add(glanz.sample(o).rgb), rand = mix(0.45, 1, smoothstep(0.95, 0.3, length(m.mul(vec2(1, 1.08))).mul(1.2)));
  return vec4(f.mul(rand).mul(belichtung).mul(interleavedGradientNoise(screenCoordinate.add(time.mul(61))).sub(0.5).mul(0.03).add(1)), 1);
})();

const ton = new Ton(), laeufer = new Laeufer(), tasten = new Set(); let gesperrt = false, messwerte = false, zieht = false;   // gesperrt = Spiel läuft
addEventListener('keydown', e => { if (e.code === 'F3') { messwerte = !messwerte; e.preventDefault(); } if (gesperrt && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyM' && !e.repeat) ton.stumm = !ton.stumm; if (e.code === 'KeyF' && !e.repeat) lichtStimmung(tuerkis = !tuerkis); if (e.code === 'KeyG' && !e.repeat) { schnell = !schnell; schaerfe(); try { localStorage.setItem('zisterne-schnell', schnell ? '1' : '0'); } catch { /* egal */ } } tasten.add(e.code); });
document.addEventListener('visibilitychange', () => { if (ton.fertig) document.hidden ? ton.ctx.suspend() : ton.ctx.resume(); });
addEventListener('keyup', e => tasten.delete(e.code)); addEventListener('blur', () => tasten.clear());
const spielen = an => { gesperrt = an; zieht = false; tasten.clear(); el('start').classList.toggle('aus', an); if (!an) el('meldung').textContent = 'Pause. Klicken zum Weitergehen.'; };
const gefangen = () => document.pointerLockElement === renderer.domElement;
// Lässt sich die Maus nicht einfangen, geht es trotzdem los: dann mit gedrückter Maustaste umsehen, Esc = Pause
let bereit = false;   // erst nach dem Übersetzen der Grafikprogramme (vorbereiten.js)
el('start').addEventListener('click', async () => { if (!bereit) return; try { ton.start(); } catch (e) { console.warn('Kein Ton:', e); } try { await renderer.domElement.requestPointerLock(); } catch { /* Ersatz unten */ } setTimeout(() => { if (!gefangen()) spielen(true); }, 150); });
document.addEventListener('pointerlockchange', () => spielen(gefangen()));
addEventListener('keydown', e => { if (e.code === 'Escape' && gesperrt && !gefangen()) spielen(false); });
renderer.domElement.addEventListener('pointerdown', () => { zieht = true; if (gesperrt && !gefangen()) renderer.domElement.requestPointerLock()?.catch?.(() => {}); }); addEventListener('pointerup', () => { zieht = false; });
addEventListener('mousemove', e => { if (!gesperrt || !(gefangen() || zieht)) return; laeufer.gier -= e.movementX * 0.0021; laeufer.nick = Math.max(-1.5, Math.min(1.5, laeufer.nick - e.movementY * 0.0021)); });
addEventListener('resize', () => { schaerfe(); kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix(); });

const an = (...c) => c.some(k => tasten.has(k)) ? 1 : 0;
let letzte = performance.now(), bilder = 0, seit = letzte, bps = 0;
function bild(jetzt) {
  const dt = Math.min(0.1, Math.max(0, (jetzt - letzte) / 1000)); letzte = jetzt; W.zeit.value += dt;
  if (gesperrt) laeufer.schritt(dt, { vor: an('KeyW', 'ArrowUp') - an('KeyS', 'ArrowDown'), seite: an('KeyD', 'ArrowRight') - an('KeyA', 'ArrowLeft'), rennen: an('ShiftLeft', 'ShiftRight'), ducken: an('KeyC'), springen: an('Space') });
  ton.bild(dt, W.zeit.value, laeufer, gesperrt); fallen(W.zeit.value, laeufer.x, laeufer.z);
  const g = laeufer.weg * Math.PI / 0.75;
  kamera.position.set(laeufer.x + Math.cos(laeufer.gier) * Math.sin(g) * 0.012, laeufer.y + laeufer.auge + Math.abs(Math.cos(g)) * 0.022 - 0.022, laeufer.z - Math.sin(laeufer.gier) * Math.sin(g) * 0.012);
  kamera.rotation.set(laeufer.nick, laeufer.gier, 0);
  pipeline.render();
  if (++bilder && jetzt - seit > 500) { bps = bilder * 1000 / (jetzt - seit); bilder = 0; seit = jetzt; el('info').style.display = messwerte ? 'block' : 'none'; if (messwerte) el('info').textContent = `${bps.toFixed(0)} Bilder/s   x ${laeufer.x.toFixed(1)}  z ${laeufer.z.toFixed(1)}  Höhe ${laeufer.y.toFixed(2)}   ${laeufer.beruehrt}`; }
}
// Erst alle Grafikprogramme übersetzen und zwei Bilder fertig rechnen lassen, dann freigeben
await vorbereiten(renderer, szene, () => bild(performance.now()), (n, von) => { el('meldung').textContent = `Die Zisterne wird aufgebaut … ${n} von ${von}`; });
for (let i = 0; i < 2; i++) { renderer._nodes.nodeFrame.update(); bild(performance.now()); await renderer.backend.device.queue.onSubmittedWorkDone(); }
renderer.setAnimationLoop(bild); bereit = true;
el('meldung').textContent = 'Klicken zum Losgehen';

window.ZI = { M, L, W, belichtung, linse, glanz, pipeline, bild, ton, laeufer, kamera, szene, halle, renderer, materialien, ohneMenue: () => el('start').classList.add('aus'),
  sicht: (x, z, gier = 0, nick = 0, y = bodenhoehe(x, z)) => Object.assign(laeufer, { x, z, gier, nick, y, vx: 0, vz: 0, vy: 0, weg: 0, auge: M.auge }),
  stand: () => ({ bps: +bps.toFixed(1), dreiecke, bauzeit: Math.round(bauzeit), webgpu: !!renderer.backend.isWebGPUBackend, x: laeufer.x, y: laeufer.y, z: laeufer.z, aufrufe: renderer.info.render.drawCalls }) };
