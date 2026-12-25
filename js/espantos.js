// Los espantos del aguacero: quién es quién, cómo piensan y cómo pegan.
import * as THREE from 'three';
import { espanto, trote, brillo, SUMA } from './gente.js';
import { son } from './audio.js';

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), hacia = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), difa = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), gira = (a, b, k) => a + difa(a, b) * Math.min(1, k);
export const TIPOS = {
  sombra: { hp: 40, v: 2.7, al: 1.6, d: 11, av: .65, de: 1.1, r: .4, plata: 8, ve: 13 },
  sombra2: { hp: 34, v: 3.2, al: 1.6, d: 10, av: .55, de: 1, r: .4, plata: 9, ve: 14 },
  perro: { hp: 28, v: 5.4, al: 1.5, d: 9, av: .45, de: 1, r: .5, plata: 6, ve: 16 },
  mula: { hp: 260, v: 3.8, al: 2.6, d: 20, av: .75, de: 1.3, r: 1, plata: 90, ve: 20, jefe: 'La Mula Herrada', trucos: ['embiste'] },
  sombreron: { hp: 300, v: 3.4, al: 2.5, d: 18, av: .7, de: 1.2, r: .6, plata: 110, ve: 22, jefe: 'El Sombrerón', trucos: ['perros', 'lazo', 'embiste'] },
  llorona: { hp: 300, v: 2.9, al: 2.5, d: 17, av: .8, de: 1.4, r: .7, plata: 120, ve: 24, jefe: 'La Llorona del Aguacero', trucos: ['escupe', 'escupe', 'lazo'] },
  mohan: { hp: 640, v: 3.3, al: 3.1, d: 24, av: .85, de: 1.1, r: .8, plata: 0, ve: 40, jefe: 'El Mohán', trucos: ['embiste', 'escupe', 'tumbo'] },
};
const texAro = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 84, 128, 128, 128); r.addColorStop(0, '#fff0'); r.addColorStop(.8, '#ffffffd0'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
const X = { x: 0, z: 0 };

export class Espantos {
  constructor(M, J) { this.M = M; this.J = J; this.L = []; this.tiros = []; this.aros = []; this.gotas = []; this.temblor = 0; }
  nace(t, x, z, o = {}) { const T = TIPOS[t], e = { t, T, a: null, p: new THREE.Vector3(x, 0, z), casa: new THREE.Vector3(x, 0, z), hp: T.hp, es: 'quieto', c: 0, cara: Math.random() * 6, anda: 0, mareo: 0, flash: 0, n: 0, espera: 1, ...o }; this.L.push(e); return e; }
  viste(e) { if (e.a) return; e.a = espanto(e.t); this.M.esc.add(e.a.root); e.aro = new THREE.Mesh(new THREE.RingGeometry(e.T.r + .35, e.T.r + .5, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4a2e').multiplyScalar(2.4), toneMapped: false, ...SUMA })); e.aro.renderOrder = 14; this.M.esc.add(e.aro); }
  desviste(e) { if (!e.a) return; this.M.esc.remove(e.a.root, e.aro); e.aro.geometry.dispose(); e.aro.material.dispose(); e.a.soltar(); e.a = null; }
  quita(e) { this.desviste(e); this.L = this.L.filter(o => o !== e); }
  vacia() { [...this.L].forEach(e => this.quita(e)); this.tiros.forEach(s => this.M.esc.remove(s.m)); this.aros.forEach(r => this.M.esc.remove(r.m)); this.tiros = []; this.aros = []; }
  jefe() { return this.L.find(e => e.T.jefe && e.a && dist(e.p, this.J.p) < 26 && dist(this.J.p, e.casa) < e.T.ve + 8); }
  amenaza() { return this.L.some(e => e.a && dist(e.p, this.J.p) < (e.T.jefe ? e.T.ve : 11)); }
  onda(p, max, color, d, dur) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texAro, color: new THREE.Color(color).multiplyScalar(d ? 2.2 : 1), toneMapped: false, ...SUMA })); m.renderOrder = 15; m.position.set(p.x, this.M.altura(p.x, p.z) + .22, p.z); this.M.esc.add(m); this.aros.push({ m, p: { x: p.x, z: p.z }, max, d, dur, t: 0 }); }
  salpica(p, n = 10) { const y = this.M.altura(p.x, p.z) + 1.2; for (let i = 0; i < n; i++) { const g = brillo('#cfe3ee', .08 + Math.random() * .13, 1.4); g.position.set(p.x, y, p.z); this.M.esc.add(g); this.gotas.push({ g, v: new THREE.Vector3((Math.random() - .5) * 5, 1 + Math.random() * 3, (Math.random() - .5) * 5), t: .5 }); } }
  tira(e, a, v, color) { const m = brillo(color, .95, 2); m.add(brillo('#ffffff', .4, 2)); this.M.esc.add(m); this.tiros.push({ m, p: { x: e.p.x, z: e.p.z }, v: { x: Math.sin(a) * v, z: Math.cos(a) * v }, t: 3.2, d: e.T.d * .7 }); }
  marea(p, r) { for (const e of this.L) if (dist(e.p, p) < r) { e.mareo = e.T.jefe ? 1.4 : 2.8; e.es = 'quieto'; e.c = 0; } }
  pega(e, d) {
    e.hp -= d; e.flash = .15; son('golpe'); this.salpica(e.p); e.alerta = true; if (!e.T.jefe) { e.mareo = .4; e.es = 'quieto'; e.c = 0; const a = hacia(this.J.p, e.p); X.x = e.p.x; X.z = e.p.z; e.p.x += Math.sin(a) * .6; e.p.z += Math.cos(a) * .6; this.M.chocar(e.p, e.T.r, X); }
    if (e.hp > 0) return; this.onda(e.p, 2 + e.T.r, '#d6e8f5', 0, .5); this.quita(e); this.alCaer(e);
  }
  piensa(e, dt) {
    const T = e.T, J = this.J, M = this.M, d = dist(e.p, J.p), aJ = hacia(e.p, J.p); if (d > (T.jefe ? 110 : 75)) return this.desviste(e); this.viste(e); X.x = e.p.x; X.z = e.p.z; const viejo = { ...X }; e.c += dt; e.flash = Math.max(0, e.flash - dt); let v = 0;
    if (e.mareo > 0) e.mareo -= dt;
    else if (e.es === 'quieto') {
      const lejos = dist(J.p, e.casa), ve = d < T.ve && J.hp > 0 && (e.alerta || T.jefe || M.despejado(e.p, J.p));
      if (ve && lejos < T.ve + (T.jefe ? 8 : 14)) {
        if (!e.alerta && e.t === 'perro') son('ladra'); if (!e.alerta && e.t === 'llorona') son('llanto'); e.alerta = true; e.cara = gira(e.cara, aJ, dt * 8); e.espera -= dt;
        if (T.jefe && e.espera <= 0 && d > T.al) { const k = T.trucos[e.n++ % T.trucos.length]; e.es = k; e.c = 0; if (k === 'escupe' && e.t === 'llorona') son('llanto'); else if (k === 'perros' || k === 'lazo') son('cadena'); else if (k !== 'tumbo') son('mal'); }
        else if (d > T.al * .85) v = T.v; else { e.es = e.t === 'mohan' && ++e.n % 3 === 0 ? 'tumbo' : 'amaga'; e.c = 0; }
      } else { e.alerta = false; if (dist(e.p, e.casa) > 1.5) { e.cara = gira(e.cara, hacia(e.p, e.casa), dt * 5); v = T.v * .5; } if (T.jefe && lejos > T.ve + 8) e.hp = Math.min(T.hp, e.hp + T.hp * dt * .2); }
    } else if (e.es === 'amaga') { if (e.c < T.av * .7) e.cara = gira(e.cara, aJ, dt * 6); if (e.c >= T.av) { if (d < T.al + .5 && Math.abs(difa(e.cara, aJ)) < 1.2) J.recibe(T.d, e.p); e.es = 'toma'; e.c = 0; son('aire'); } }
    else if (e.es === 'embiste') { e.cara = gira(e.cara, aJ, dt * 5); if (e.c > .85) { e.es = 'corre'; e.c = 0; e.dio = false; son('tumbo'); } }
    else if (e.es === 'corre') { v = 13; if (!e.dio && d < T.r + .9) { e.dio = true; J.recibe(T.d * 1.1, e.p); } if (e.c > .95) { e.es = 'toma'; e.c = -.5; e.espera = 4; } }
    else if (e.es === 'escupe') { e.cara = gira(e.cara, aJ, dt * 7); if (e.c > .9) { (e.hp < T.hp / 2 ? [-.5, -.25, 0, .25, .5] : [-.32, 0, .32]).forEach(s => this.tira(e, e.cara + s, 9, e.t === 'mohan' ? '#ffd84a' : '#6fe6ff')); e.es = 'toma'; e.c = -.3; e.espera = 3; son('aire'); } }
    else if (e.es === 'perros') { if (e.c > 1) { for (const s of [-1, 1]) if (this.L.filter(o => o.t === 'perro' && o.de === e).length < 3) { const q = M.hueco(e.p.x + Math.cos(e.cara) * s * 2.2, e.p.z - Math.sin(e.cara) * s * 2.2, .5); this.nace('perro', q.x, q.z, { de: e, alerta: true, casa: e.casa }); } son('ladra'); e.es = 'toma'; e.c = -.3; e.espera = 5; } }
    else if (e.es === 'lazo') { e.cara = gira(e.cara, aJ, dt * 4); if (e.c > .95) { this.onda(e.p, 10, e.t === 'llorona' ? '#6fe6ff' : '#ff9a4a', T.d * .9, 1); e.es = 'toma'; e.c = -.3; e.espera = 3.4; son('tumbo'); this.temblor = .3; } }
    else if (e.es === 'tumbo') { if (e.c > 1) { this.onda(e.p, 13, '#ffd84a', 26, 1.1); e.es = 'toma'; e.c = -.5; e.espera = 3; son('tumbo'); this.temblor = .5; } }
    else if (e.es === 'toma' && e.c > T.de) { e.es = 'quieto'; e.c = 0; }
    if (v) { e.p.x += Math.sin(e.cara) * v * dt; e.p.z += Math.cos(e.cara) * v * dt; e.anda += dt * v; }
    for (const o of this.L) if (o !== e && o.a) { const q = dist(e.p, o.p), m = T.r + o.T.r; if (q > 0 && q < m) { const k = (m - q) / q * .5; e.p.x += (e.p.x - o.p.x) * k; e.p.z += (e.p.z - o.p.z) * k; } }
    const pm = T.r + .35; if (d < pm && d > 0 && e.es !== 'corre') { e.p.x -= Math.sin(aJ) * (pm - d); e.p.z -= Math.cos(aJ) * (pm - d); }
    M.chocar(e.p, Math.min(T.r, .7), viejo); if (e.es === 'corre' && dist(e.p, viejo) < v * dt * .35 && e.c > .1) { e.es = 'toma'; e.c = -1.4; e.espera = 4; e.mareo = 1.2; son('tumbo'); this.temblor = .35; this.salpica(e.p, 14); } // se estrelló
    const a = e.a, av = ['amaga', 'embiste', 'escupe', 'tumbo', 'perros', 'lazo'].includes(e.es) ? Math.min(1, e.c * 3) : 0, y = M.altura(e.p.x, e.p.z), da = e.es === 'toma' && e.c > -.5 && e.c < .3;
    a.root.position.set(e.p.x, y + (a.flota ? .26 + Math.sin(M.t * 2) * .1 : 0), e.p.z); a.root.rotation.set(av * -.12 + (da ? .16 : 0) + (e.mareo > 0 ? -.12 : 0), e.cara, 0, 'YXZ'); for (const m of a.mats) m.emissive.setScalar(e.flash * 3); e.aro.visible = av > 0; e.aro.position.set(e.p.x, y + .1, e.p.z); M.huellas.poner(e.p.x, y, e.p.z, T.r * 3.4 * (a.flota ? .8 : 1), e.cara, e.t === 'mula' || e.t === 'perro' ? 1.5 : 1);
    if (e.t === 'perro' || e.t === 'mula') trote(a, e.anda * (e.t === 'perro' ? 2.4 : 2), v ? 1 : .06, av);
    else {
      a.poner(v > 8 ? 'sprint' : v ? (e.t === 'sombra' || e.t === 'sombra2' ? 'zombie' : 'walk') : 'idle', v ? (e.t === 'mohan' ? .9 : 1.35) : 1); a.paso(dt);
      if (av) { a.brazo('R', [-.35, .75, -.2], [0, 1, .3], av); if (e.t !== 'mohan') a.brazo('L', [.35, .6, -.1], [0, 1, .4], av); } else if (da) { a.brazo('R', [-.05, -.2, 1], [.1, -.45, 1]); a.brazo('L', [.15, -.2, 1], [0, -.45, 1]); } else if (/^sombra/.test(e.t) && e.alerta) { a.brazo('R', [-.25, -.15, 1], [.05, .1, 1], .85); a.brazo('L', [.25, -.25, 1], [-.05, 0, 1], .85); } else if (a.baston) a.brazo('R', [-.45, -.75, .35], [-.15, -.1, 1]);
      if (a.baston) { const h = a.root.worldToLocal(new THREE.Vector3().setFromMatrixPosition(a.h.R_Hand.matrixWorld)); a.baston.position.set(h.x, h.y + .1, h.z + .04); a.baston.rotation.x = da ? 1.1 : av * -.5; }
    }
  }
  paso(dt) {
    for (const e of [...this.L]) this.piensa(e, dt); const J = this.J, M = this.M;
    for (const s of [...this.tiros]) { s.t -= dt; s.p.x += s.v.x * dt; s.p.z += s.v.z * dt; s.m.position.set(s.p.x, M.altura(s.p.x, s.p.z) + 1.15, s.p.z); const da = dist(s.p, J.p) < .7; if (da) J.recibe(s.d, { x: s.p.x - s.v.x, z: s.p.z - s.v.z }); if (da || s.t < 0 || M.clase(s.p.x, s.p.z) === 12) { M.esc.remove(s.m); this.tiros = this.tiros.filter(o => o !== s); } }
  }
  adornos(dt) {
    const J = this.J, M = this.M; this.temblor = Math.max(0, this.temblor - dt);
    for (const r of [...this.aros]) { r.t += dt; const k = r.t / r.dur, z = Math.max(.1, r.max * k); r.m.scale.setScalar(z); r.m.material.opacity = 1 - k * .6; if (r.d && !r.ya && Math.abs(dist(J.p, r.p) - z * .93) < .8) { r.ya = true; J.recibe(r.d); } if (k >= 1) { M.esc.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); this.aros = this.aros.filter(o => o !== r); } }
    for (const b of [...this.gotas]) { b.t -= dt; b.v.y -= 9 * dt; b.g.position.addScaledVector(b.v, dt); b.g.material.opacity = b.t * 2; if (b.t <= 0) { M.esc.remove(b.g); b.g.material.dispose(); this.gotas.splice(this.gotas.indexOf(b), 1); } }
  }
}
