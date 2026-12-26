// Gente por los andenes y palomas en el parque.
import * as THREE from 'three';
import { Actor, paraguas, paloma } from './gente.js';
import { via, clase } from './suelo.js';

export const CARAS = ['Male_Adult_12', 'Female_Adult_07', 'Business_Male_02', 'Female_Adult_04', 'Male_Adult_14', 'Female_Adult_01', 'Female_Adult_12', 'Sports_Male_01', 'Male_Adult_18', 'Female_Adult_06', 'Construction_Male_07', 'Female_Adult_13'];
const TELAS = ['#1d1f24', '#6e1c27', '#1f4a3a', '#a8802a', '#2b3f73', '#17181b', '#54305e'], AR = new THREE.Vector3(0, 1, 0), dv = new THREE.Vector3(), qz = new THREE.Quaternion(), mez = THREE.MathUtils.lerp;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), hacia = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), difa = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), gira = (a, b, k) => a + difa(a, b) * Math.min(1, k);
export const empuna = (u, a, d, ab) => { u.visible = true; u.position.setFromMatrixPosition(a.h.R_Hand.matrixWorld); dv.set(...d).normalize().applyQuaternion(a.root.getWorldQuaternion(qz)); u.quaternion.setFromUnitVectors(AR, dv); u.userData.abrir(ab); };
export const cubrir = (a, u) => { a.brazo('R', [-.26, -.80, .40], [.12, .70, .58]); empuna(u, a, [.10, 1, -.09], true); };
const pisa = (x, z) => { const c = clase(x, z); return c >= 5 && c <= 8 && via(x, z) < -.35; };

export class Vida {
  constructor(M, n, nidos = []) { // nidos: [x, z, cuántas palomas]
    this.M = M; this.g = []; this.a = []; this.on = true; this.fr = new THREE.Frustum(); this.mt = new THREE.Matrix4(); this.bo = new THREE.Sphere(new THREE.Vector3(), 1.2);
    for (let i = 0; i < n; i++) { const a = new Actor(CARAS[i % CARAS.length], { escala: .95 + Math.random() * .09 }), u = i % 5 === 4 ? null : paraguas(TELAS[i % 7], .95 + Math.random() * .15); M.esc.add(a.root); a.root.visible = false; if (u) { u.visible = false; M.esc.add(u); } this.g.push({ a, u, p: new THREE.Vector3(9e4, 0, 0), m: null, v: 1.15 + Math.random() * .4, q: 0, sal: 0 }); }
    for (const [x, z, k] of nidos) for (let i = 0; i < k; i++) { const q = M.hueco(x + (Math.random() - .5) * 26, z + (Math.random() - .5) * 26, .3), a = paloma(); M.esc.add(a.root); a.root.rotation.y = Math.random() * 6; this.a.push({ a, h: q, p: q.clone(), y: 0, vu: 0, d: 0, f: Math.random() * 9 }); }
  }
  ver(v) { this.on = v; if (!v) { for (const w of this.g) { w.a.root.visible = false; if (w.u) w.u.visible = false; w.p.x = 9e4; } for (const b of this.a) b.a.root.visible = false; } }
  enCuadro(x, z) { if (!this.li) { const c = this.M.cam; this.fr.setFromProjectionMatrix(this.mt.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); this.li = 1; } this.bo.center.set(x, this.M.altura(x, z) + 1, z); return this.fr.intersectsSphere(this.bo); }
  tramo(w, r0) { let m = null, mb = -9; for (let k = 0; k < 14; k++) { const a = k < 9 && r0 !== null ? r0 + (k - 4) * .22 : Math.random() * 6.283, sx = Math.sin(a), cz = Math.cos(a); let l = 0; while (l < 26 && pisa(w.p.x + sx * (l + 1), w.p.z + cz * (l + 1)) && pisa(w.p.x + sx * (l + 1) + cz * .5, w.p.z + cz * (l + 1) - sx * .5)) l++; const q = l + (r0 !== null ? Math.cos(a - r0) * 9 : 0) + Math.random() * 3; if (l > 3 && q > mb) { mb = q; m = { x: w.p.x + sx * l * .94, z: w.p.z + cz * l * .94 }; } } return m; }
  paso(dt, foco, jug, R = 78) {
    if (!this.on) return; this.li = 0; const M = this.M, c = M.cam.position;
    for (const w of this.g) {
      let d = Math.hypot(w.p.x - foco.x, w.p.z - foco.z);
      if (d > R) { for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, r = R * (.28 + Math.random() * .6), x = foco.x + Math.sin(a) * r, z = foco.z + Math.cos(a) * r; if (!pisa(x, z) || !M.libre(x, z, .35) || w.ya && r < R * .55 && this.enCuadro(x, z)) continue; w.p.set(x, 0, z); w.cara = Math.random() * 6; w.m = this.tramo(w, null); w.q = 0; if (w.m) break; w.p.x = 9e4; } w.ya = 1; d = Math.hypot(w.p.x - foco.x, w.p.z - foco.z); }
      const ve = d < R + 4; w.a.root.visible = ve; if (w.u) w.u.visible = ve && M.sol < .85; if (!ve) continue; const v0 = { x: w.p.x, z: w.p.z };
      if (!w.m || dist(w.p, w.m) < .9 || w.q > 1.5) { w.m = this.tramo(w, w.m && w.q <= 1.5 ? w.cara : null); w.q = 0; if (!w.m) { w.p.x = 9e4; continue; } }
      const o = hacia(w.p, w.m), aj = jug && dist(w.p, jug) < 1.3; w.cara = gira(w.cara, aj ? o + .9 : o, dt * 4); w.p.x += Math.sin(w.cara) * w.v * dt; w.p.z += Math.cos(w.cara) * w.v * dt; M.chocar(w.p, .3, v0); w.q = dist(w.p, v0) < w.v * dt * .4 ? w.q + dt : Math.max(0, w.q - dt);
      const y = M.altura(w.p.x, w.p.z); w.y = w.y === undefined || Math.abs(w.y - y) > 1 ? y : mez(w.y, y, Math.min(1, dt * 10)); w.a.root.position.set(w.p.x, w.y, w.p.z); w.a.root.rotation.y = w.cara; w.sal += dt;
      if (Math.hypot(w.p.x - c.x, w.p.z - c.z) < 45 || w.sal > .07 || !w.a.va) { w.a.poner('walk', w.v / 1.42); w.a.paso(w.sal); w.sal = 0; if (w.u && M.sol < .85) cubrir(w.a, w.u); } M.huellas?.poner(w.p.x, w.y, w.p.z, 1);
    }
    for (const b of this.a) {
      const d = Math.hypot(b.h.x - c.x, b.h.z - c.z); b.a.root.visible = d < 60; if (d >= 60) continue; if (!b.vu && jug && dist(b.p, jug) < 3.2) { b.vu = 3 + Math.random() * 3; b.d = hacia(jug, b.p) + (Math.random() - .5); }
      if (b.vu > 0) { b.vu -= dt; const s = b.vu > 1.4; b.p.x += Math.sin(b.d) * 5 * dt * (s ? 1 : .3); b.p.z += Math.cos(b.d) * 5 * dt * (s ? 1 : .3); b.y = s ? Math.min(7, b.y + dt * 4) : Math.max(0, b.y - dt * 5); b.a.root.rotation.y = b.d; b.a.root.updateMatrixWorld(true); const f = Math.sin(M.t * 30 + b.f) * 1.1; b.a.torcer('L_UpperArm', [0, 0, 1], f, true); b.a.torcer('R_UpperArm', [0, 0, 1], -f, true); if (b.vu <= 0) { b.vu = 0; b.y = 0; for (const h of ['L_UpperArm', 'R_UpperArm']) b.a.h[h]?.quaternion.copy(b.a.rep[h]); if (dist(b.p, b.h) > 20) b.p.copy(b.h); } }
      b.a.root.position.set(b.p.x, M.altura(b.p.x, b.p.z) + b.y, b.p.z); b.a.root.rotation.x = b.vu ? 0 : Math.max(0, Math.sin(M.t * 2.2 + b.f) - .75) * 2.4;
    }
  }
}
