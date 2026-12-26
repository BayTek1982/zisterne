// Flaches, klares Wasser: spiegelt die Halle echt (sie wird gespiegelt noch einmal gezeichnet), wird mit der Weglänge trüber, feine Wellen und Tropfenringe.
import * as THREE from 'three';
import { Fn, vec2, vec3, vec4, float, reflector, uniform, positionWorld, cameraPosition, time, floor, fract, sin, exp, pow, ivec2, int, textureLoad, length, clamp, normalize, dot, mx_noise_float, smoothstep } from 'three/tsl';
import { M } from './masse.js';
import { KACHEL, TAFEL, TAKT, tafel } from './tropfen.js';

export const W = { zeit: uniform(0), welle: uniform(1), trueb: uniform(1.5), farbe: uniform(new THREE.Color(0.010, 0.0075, 0.004)) };
export function wasserAnlegen(S, szene) {
  const r = reflector({ resolutionScale: 0.7, bounces: false, samples: 4 }); r.target.rotation.x = -Math.PI / 2; r.target.position.set(0, M.wasser, 0); szene.add(r.target);
  const liste = new THREE.DataTexture(tafel, TAFEL, TAFEL, THREE.RGBAFormat, THREE.FloatType); liste.needsUpdate = true;
  const fach = (a, b) => textureLoad(liste, ivec2(int(a.mod(TAFEL)), int(b.mod(TAFEL))));
  const neigung = Fn(([p]) => {   // Neigung der Oberfläche in x und z
    const h = q => mx_noise_float(vec3(q.mul(0.55), time.mul(0.10))).mul(0.9).add(mx_noise_float(vec3(q.mul(2.1).add(17), time.mul(0.22))).mul(0.16)), e = 0.06, m = h(p), n = vec2(h(p.add(vec2(e, 0))).sub(m), h(p.add(vec2(0, e))).sub(m)).div(e).mul(0.0024).toVar();
    // Tropfen von der Decke: je Kachel ab und zu ein Ring (gleiche Rechnung wie kachel() in tropfen.js, damit der Ton dazu passt)
    const k = p.div(KACHEL), zelle = floor(k).add(32).toVar(), z = fach(zelle.x, zelle.y).toVar(), dauer = z.r.mul(TAKT[1]).add(TAKT[0]), takt = W.zeit.div(dauer).add(z.a).toVar(), nr = floor(takt), tropfen = fach(nr.mul(7).add(zelle.x), nr.mul(3).add(zelle.y)).toVar(), d = fract(k).sub(tropfen.yz.mul(0.5).add(0.25)).mul(KACHEL).toVar(), l = length(d).max(0.001), alter = fract(takt).mul(dauer), front = l.sub(alter.mul(0.38));
    n.addAssign(d.div(l).mul(sin(front.mul(70)).mul(exp(pow(front.div(0.11), 2).negate())).mul(exp(alter.mul(-1.1))).mul(smoothstep(1.2, 0.9, l)).mul(tropfen.r.mul(0.03).add(0.02))));
    return n.mul(W.welle);
  });
  const blick = cameraPosition.sub(positionWorld), weit = length(blick), n2 = neigung(positionWorld.xz).mul(smoothstep(45, 6, weit).mul(0.85).add(0.15)).toVar(), n = normalize(vec3(n2.x.negate(), 1, n2.y.negate())), c = clamp(dot(blick.div(weit), n), 0, 1);
  // Spiegelung kräftiger als bei echtem Wasser (wie im Zielbild); die Verschiebung im Spiegelbild wächst nicht mit der Entfernung, weil sie schon im Bild gemessen wird
  const F = pow(c.oneMinus(), 3.6).mul(0.95).add(0.05), m = S.wasser; r.uvNode = r.uvNode.add(vec2(n2.x, n2.y.mul(1.6)).mul(0.9));
  const klar = exp(W.trueb.mul(-M.wasser).div(c.max(0.12).mul(0.66).add(0.34))), trueb = klar.oneMinus(), deckt = F.add(F.oneMinus().mul(trueb));
  m.colorNode = vec4(r.rgb.mul(F).add(vec3(W.farbe).mul(F.oneMinus()).mul(trueb)).div(deckt), 1); m.opacityNode = deckt; m.needsUpdate = true; S.spiegel = r;
}
