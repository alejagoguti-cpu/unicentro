// Árboles del censo de Bogotá: racimos de hojas fotografiadas sobre troncos escaneados; a lo lejos, estampas horneadas al cargar.
import { alCanal, coseno } from './eje.js';
import * as THREE from 'three';
import { mirada, LOD } from './piezas.js';
import { U, HI, parchar } from './luz.js';
import { caja, json, imagen, Capas, MEM, porTandas } from './datos.js';
import { terreno, piso, clase } from './suelo.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0);
const JUEGOS = ['palma', 'con', 'euca', 'sauce', 'fro', 'aca', 'arb', 'sbu', 'yuca', 'frai', 'sea']; // las diez especies del censo y una variante
const VAR = [[0], [1], [2], [3], [4, 4, 5, 4, 4], [5], [4, 5, 4, 6, 4], [7, 10], [7, 10], [7, 10]], RX = [1, .8, .8, 1, 1, 1, 1.05, 1.1, 1, 1, 1.1];
let s_ = 1; const R = (a = 0, b = 1) => a + (b - a) * ((s_ = s_ * 16807 % 2147483647) / 2147483647);

class Malla {
  constructor() { this.p = []; this.n = []; this.u = []; this.a = []; this.c = []; this.i = []; }
  v(p, n, u, v, capa, hoja, ao, mece, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.a.push(capa, hoja, ao * 255, mece * 255); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  // cartón de hojas: centro, eje de crecimiento, medio ancho y medio alto, recuadro del arreglo
  carta(c, up, gira, w, h, capa, q, ao, eje, rad, tinte, mece, pie = false) {
    const ref = Math.abs(up.y) > .93 ? new V3(1, 0, 0) : UP, s = new V3().crossVectors(up, ref).normalize().applyAxisAngle(up, gira), k = this.p.length / 3, e = .004;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = c.clone().addScaledVector(s, a * w).addScaledVector(up, pie ? (b + 1) * h : b * h), n = p.clone().sub(eje).divide(rad).normalize().addScaledVector(up, .25).normalize(); this.v(p, n, q[0] + (a < 0 ? e : q[2] - e), q[1] + (b > 0 ? e : q[3] - e), capa, 1, ao, mece * (pie ? (b + 1) / 2 : 1), tinte); }
    this.i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  tubo(P, r, lados, capa, tinte, vm = 1) { // P: puntos; r: radios
    const k = this.p.length / 3; let l = 0; for (let j = 0; j < P.length; j++) { if (j) l += P[j].distanceTo(P[j - 1]); const d = (P[j + 1] || P[j]).clone().sub(P[j - 1] || P[j]).normalize(), s = new V3().crossVectors(d, Math.abs(d.z) > .9 ? UP : new V3(0, 0, 1)).normalize(), t = new V3().crossVectors(s, d); for (let i = 0; i <= lados; i++) { const a = i / lados * 6.2832, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)); this.v(P[j].clone().addScaledVector(n, r[j]), n, i / lados * 2, l * vm, capa, 0, .55 + .45 * Math.min(1, P[j].y * 3), Math.max(0, P[j].y - .3) * .3, tinte); } }
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < lados; i++) { const a = k + j * (lados + 1) + i, b = a + lados + 1; this.i.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  tronco(t, k, j, T, tinte, d = 1, m = null) {
    const p = t(`${k}p${j}`), n = t(`${k}n${j}`), u = t(`${k}u${j}`), x = t(`${k}i${j}`), b = this.p.length / 3, [c, eu] = T; for (let i = 0; i < p.n; i++) { const q = new V3(p[0][i], p[1][i], p[2][i]).multiplyScalar(1 / 30000); if (m) q.multiply(m); this.v(q, new V3(n[0][i], n[1][i], n[2][i]).normalize(), u[0][i] / eu, u[1][i] / eu, c, 0, (.5 + .5 * Math.min(1, q.y * 4)) * d, Math.max(0, q.y - .35) * .3, tinte); }
    for (let i = 0; i < x.n; i++) this.i.push(b + x[0][i], b + x[1][i], b + x[2][i]);
  }
  geo() {
    const g = new THREE.BufferGeometry(), n = new Int8Array(this.n.length / 3 * 4); for (let i = 0; i < this.n.length / 3; i++) for (let w = 0; w < 3; w++) n[i * 4 + w] = this.n[i * 3 + w] * 127;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aX', new THREE.BufferAttribute(new Uint8Array(this.a), 4)); g.setAttribute('aT', new THREE.BufferAttribute(new Uint8Array(this.c.map(v => Math.min(255, v * 128))), 3, true)); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}

function construir(nombre, t, J, lejos) {
  s_ = 77 + nombre.length * 131 + nombre.charCodeAt(0); const M = new Malla(), Q = [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]], T = v => { const k = R(.72, 1.26) * v, h = R(-.1, .16); return [k * (1 + h), k, k * (1 - Math.abs(h) * .6)]; };
  if (J[nombre]) {
    const o = J[nombre], G = t(nombre + 'G'), capa = ['con', 'fro', 'aca', 'arb', 'sea', 'sbu'].indexOf(nombre), N = G.n, C = []; for (let i = 0; i < N; i++) C.push({ c: new V3(G[0][i], G[1][i], G[2][i]).multiplyScalar(1 / 30000), r: G[3][i] / 30000, n: G[4][i] / 4000, d: new V3(G[5][i], G[6][i], G[7][i]).normalize() });
    const chico = nombre === 'sbu' || nombre === 'sea', eje = new V3(); C.forEach(q => eje.addScaledVector(q.c, 1 / N)); let rm = 0, y0 = 1, y1 = 0; C.forEach(q => { rm = Math.max(rm, Math.hypot(q.c.x - eje.x, q.c.z - eje.z)); y0 = Math.min(y0, q.c.y); y1 = Math.max(y1, q.c.y); }); const rad = new V3(rm, (y1 - y0) * .55, rm), con = nombre === 'con', rk = con ? 2.7 : nombre === 'aca' ? 2.05 : 2.25;
    o.T.forEach((q, j) => { if (lejos && j === 0 && o.T.length > 1 && nombre !== 'arb') return; M.tronco(t, nombre, j, q, nombre === 'aca' ? [1.1, 1.08, 1.05] : [1, 1, 1]); });
    C.forEach((q, i) => { if (lejos && i % 3) return; q.c.add(new V3(R(-.3, .3), R(-.3, .3), R(-.3, .3)).multiplyScalar(q.r)); const e = q.c.clone().sub(eje).divide(rad), ao = (.42 + .58 * Math.min(1, e.length() * 1.05) ** 1.5) * (.66 + .34 * Math.min(1, Math.max(0, (q.c.y - y0) / (y1 - y0) * 1.5))), w = q.r * rk * (lejos ? 1.62 : 1.06) * (chico ? 1 : 1.14), nc = lejos ? 2 : con ? 2 : 3, g0 = R(0, 3.14); if (con) q.d.y -= .12; for (let k = 0; k < nc; k++) M.carta(q.c, q.d, g0 + k * 3.1416 / nc, w, w, capa, chico ? Q[(i * 7 + k * 3) % 4] : [0, 0, 1, 1], ao, eje, rad, T(1), .5 + .5 * e.length());
      // ramitas sueltas que rompen el contorno
      if (!lejos && !con && e.length() > .62) for (let k = 0; k < 4; k++) { const v = q.d.clone().multiplyScalar(R(.3, 1)).add(new V3(R(-1, 1), R(-.5, .9), R(-1, 1))).normalize(), z = w * R(.36, .56); M.carta(q.c.clone().addScaledVector(v, w * R(.55, .95)), v.lerp(UP, .25).normalize(), R(0, 3), z, z, capa, Q[(i + k) % 4], Math.min(1, ao * 1.12), eje, rad, T(1.06), 1); } });
  } else if (nombre === 'palma') { // palma de cera: tronco liso con anillos y penacho
    const P = [], r = []; for (let i = 0; i <= 12; i++) { const u = i / 12; P.push(new V3(Math.sin(u * 2.1) * .006, u * .80, 0)); r.push(.0145 - .004 * u + (i === 0 ? .006 : 0)); } M.tubo(P, r, lejos ? 7 : 12, J.aca.T[1][0], [1.95, 1.9, 1.8], 9); const c0 = P[12], n = lejos ? 15 : 27, eje = c0.clone(), rad = new V3(.25, .22, .25);
    for (let f = 0; f < n; f++) { const a = f * 2.39996, el = 1.32 - 1.95 * (f / n) + R(-.08, .08), L = R(.215, .265), seg = lejos ? 3 : 7, ti = f > n - 4 ? [1.35, 1.0, .55] : T(1), S = new V3(-Math.sin(a), 0, Math.cos(a)); let q = c0.clone(), e = el; const k = M.p.length / 3; for (let s = 0; s <= seg; s++) { const u = s / seg, d = new V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), nn = new V3().crossVectors(S, d).normalize(); if (nn.y < 0) nn.negate(); for (const b of [-1, 0, 1]) { const p = q.clone().addScaledVector(S, b * L * .2).addScaledVector(nn, b ? -L * .055 : 0), no = nn.clone().addScaledVector(S, b * .5).normalize(); M.v(p, no, .25 + b * .246, 1 - u, 6, 1, .5 + .5 * Math.min(1, u * 2.2), .5 + u, ti); } q = q.clone().addScaledVector(d, L / seg); e -= (1.25 + .35 * R()) / seg; } for (let s = 0; s < seg; s++) for (const b of [0, 1]) { const z = k + s * 3 + b; M.i.push(z, z + 1, z + 3, z + 1, z + 4, z + 3); } }
  } else if (nombre === 'euca') { // eucalipto: fuste alto, descortezado, copa rala que cuelga
    const P = [], r = []; for (let i = 0; i <= 14; i++) { const u = i / 14; P.push(new V3(Math.sin(u * 4) * .012, u * .93, Math.cos(u * 3) * .01 - .01)); r.push(.0175 * (1 - u * .86) + (i === 0 ? .006 : 0)); } const cz = J.aca.T[1][0]; M.tubo(P, r, lejos ? 6 : 10, cz, [1.7, 1.55, 1.35], 5); const eje = new V3(0, .68, 0), rad = new V3(.17, .34, .17);
    for (let b = 0; b < 26; b++) { const u = .34 + .64 * (b / 26), y = u * .93, a = b * 2.4 + R(-.3, .3), L = .16 * Math.sin(Math.PI * Math.min(1, .28 + (u - .34) * .95)) + .02, d = new V3(Math.cos(a), R(.5, 1.1), Math.sin(a)).normalize(), p0 = new V3(0, y, 0), p1 = p0.clone().addScaledVector(d, L * .6), p2 = p1.clone().add(new V3(d.x, d.y * .5, d.z).multiplyScalar(L * .5)); if (!lejos) M.tubo([p0, p1, p2], [.0045, .003, .0015], 5, cz, [1.5, 1.35, 1.2], 5); const nr = lejos ? 2 : 5; for (let k = 0; k < nr; k++) { const c = p0.clone().lerp(p2, .42 + .62 * k / (nr - .5)).add(new V3(R(-.02, .02), R(-.012, .025), R(-.02, .02))), w = R(.047, .066) * (lejos ? 1.5 : 1), e = c.clone().sub(eje).divide(rad).length(), up = new V3(d.x * .5, 1, d.z * .5).normalize(), g0 = R(0, 3); for (let z = 0; z < (lejos ? 2 : 3); z++) M.carta(c, up, g0 + z * 1.047, w, w, 7, [0, 0, .5, .5], .5 + .5 * Math.min(1, e), eje, rad, T(1), .8); } }
  } else if (nombre === 'sauce') {
    M.tronco(t, 'fro', 1, J.fro.T[1], [1, .98, .94], 1, new V3(1.1, .84, 1.1)); const eje = new V3(0, .6, 0), rad = new V3(.4, .38, .4), n = lejos ? 70 : 210;
    for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sqrt((i + .5) / n), rr = .40 * q, y = .60 + .36 * Math.sqrt(Math.max(0, 1 - q * q * .92)) + R(-.04, .03), L = R(.17, .3) * (.6 + .5 * q), c = new V3(Math.cos(a) * rr, y - L, Math.sin(a) * rr), g0 = R(0, 3.14); for (let k = 0; k < 2; k++) { const kk = M.p.length / 3; M.carta(c, UP, g0 + k * 1.57, L * .5 * (lejos ? 1.5 : 1), L, 6, [.5, 0, .5, 1], .45 + .55 * q, eje, rad, T(1), 1); M.a[(kk + 2) * 4 + 3] = M.a[(kk + 3) * 4 + 3] = 40; } }
  } else if (nombre === 'yuca') {
    const n = 4; for (let b = 0; b < n; b++) { const a = b * 1.7 + .4, h = [.72, .5, .62, .36][b], p1 = new V3(Math.cos(a) * .1, h * .5, Math.sin(a) * .1), p2 = new V3(Math.cos(a) * .19, h, Math.sin(a) * .19); M.tubo([new V3(Math.cos(a) * .03, 0, Math.sin(a) * .03), p1, p2], [.05, .036, .034], 8, J.fro.T[1][0], [1.25, 1.15, 1], 4); for (let k = 0; k < (lejos ? 2 : 5); k++) M.carta(p2.clone().add(new V3(0, .04, 0)), k === 4 ? new V3(.6, .5, .3).normalize() : UP, k * .785, .29, .29, 7, [.5, 0, .5, .5], 1, p2.clone().add(new V3(0, -.12, 0)), new V3(.3, .3, .3), T(1), .5); }
  } else if (nombre === 'frai') { // frailejón
    M.tubo([new V3(0, 0, 0), new V3(.01, .3, 0), new V3(0, .62, .01)], [.085, .1, .1], 9, J.fro.T[1][0], [.75, .6, .42], 3); for (let k = 0; k < (lejos ? 2 : 5); k++) { M.carta(new V3(0, .62, 0), k === 4 ? new V3(.5, .6, .2).normalize() : UP, k * .785, .37, .37, 7, [0, .5, .5, .5], 1, new V3(0, .4, 0), new V3(.35, .35, .35), T(1), .25); }
    if (!lejos) for (let k = 0; k < 6; k++) M.carta(new V3(0, .3, 0), UP, k * .52, .25, .36, 7, [0, .72, .5, .27], .75, new V3(0, .3, 0), new V3(.3, .6, .3), [1.1, 1, .9], 0);
  }
  return M.geo();
}

const HOJA_F = `uniform sampler2DArray uHojas, uCorteza; varying vec2 vU; varying vec4 vX; varying vec3 vT;`;
const materialArbol = (H, C, o = {}) => parchar(new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide, alphaToCoverage: true, ...o }), {
  clave: 'arbol' + (o.alphaToCoverage === false), uni: { uHojas: { value: H }, uCorteza: { value: C } }, vCab: 'attribute vec4 aX; attribute vec3 aT; varying vec2 vU; varying vec4 vX; varying vec3 vT;',
  vPos: `{ vec3 ip = instanceMatrix[3].xyz; float w = aX.w / 255., f = ip.x * .13 + ip.z * .17; transformed.x += w * (sin(uT * 1.1 + f) * .010 + sin(uT * 2.7 + f * 3. + position.y * 9.) * .0035); transformed.z += w * (cos(uT * .9 + f) * .008 + sin(uT * 3.3 + f * 2. + position.x * 14.) * .0035); }`,
  vMundo: 'vU = uv; vX = vec4(aX.xy, aX.z / 255., aX.w); vT = aT * 2.;', fCab: HOJA_F,
  color: `float dc = length(vW - cameraPosition); if (vX.y > .5) { vec4 t = texture(uHojas, vec3(vU, floor(vX.x + .5)), -1.7); vec2 qh = vU * 9. + vT.xy * 53.; float e1 = vn(qh), e2 = vn(qh * 2.7 + 11.); t.a -= .62 * smoothstep(.46, .82, e1) + .42 * smoothstep(.5, .86, e2); t.rgb *= .62 + .5 * e2 + .28 * e1; float bz = h21(gl_FragCoord.xy); if (dc < 2.4 && dc < .5 + 1.9 * bz) discard; float a = clamp((t.a - .42) / max(fwidth(t.a) * .8, .12) + .5, 0., 1.); if (a < .12) discard; diffuseColor = vec4(t.rgb * vT, a); }
    else { diffuseColor = vec4(texture(uCorteza, vec3(vU, floor(vX.x + .5))).rgb * vT * mix(1., .55, uMojado * .8), 1.); float mu = smoothstep(.45, .8, fbm(vec2(vW.x + vW.z, vW.y) * 2.3)) * smoothstep(3.5, .3, gAlto); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055, .07, .03), mu * .55); }
    diffuseColor.rgb *= vX.z; float hoja_ = step(.5, vX.y);`,
  rugosidad: 'roughnessFactor = mix(roughnessFactor, .42, uMojado * hoja_ * .8);',
  normal: 'normal = normalize(vNormal); if (vX.y > .5) { vec2 qn = vU * 7. + vT.yz * 41.; normal = normalize(normal + (vec3(vn(qn), vn(qn + 17.3), vn(qn + 31.7)) - .5) * 1.5); }', // las dos caras reciben la luz de la copa
  ao: 'cv *= mix(1., .5 + .6 * vX.z, hoja_); reflectedLight.indirectSpecular *= mix(1., .10, hoja_); reflectedLight.directSpecular *= mix(1., .25, hoja_);',
  emision: 'totalEmissiveRadiance += diffuseColor.rgb * hoja_ * vX.z * vec3(.05, .06, .03) * (1.2 - uNoche);',
});

// Césped, matas de borde y maleza alrededor de quien camina
class Matas {
  constructor(escena, H, n) {
    s_ = 5; const M = new Malla(), P = new V3(1, 1, 1), hacer = (capa, q, w, h, nc) => { const k = new Malla(); for (let i = 0; i < nc; i++) k.carta(new V3(R(-.1, .1), -.02, R(-.1, .1)), UP, i * 3.1416 / nc + .3, w, h, capa, q, 1, new V3(0, -1, 0), P, [1, 1, 1], 1, true); return k.geo(); };
    this.t = [[hacer(8, [.5, 0, .5, .5], .34, .085, 2), n], [hacer(7, [.5, .5, .5, .5], .3, .22, 3), n >> 3], [hacer(8, [0, 0, .5, .5], .19, .15, 3), n >> 3], [hacer(8, [0, .5, .5, .5], .4, .3, 3), n >> 4]].map(([g, c]) => { const o = new THREE.InstancedMesh(g, materialArbol(H, H, {}), c); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(c * 3), 3); o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = 3; o.count = 0; escena.add(o); return o; }); this.x = 1e9; this.z = 0; this.radio = 26;
  }
  paso(x, z) {
    if (Math.hypot(x - this.x, z - this.z) < 3) return; this.x = x; this.z = z; const o = new THREE.Object3D(), c = new THREE.Color(), r = this.radio, n = [0, 0, 0, 0], d = .42, h = (a, b, k) => { const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
    const pon = (k, px, pz, e, br) => { const M = this.t[k]; if (n[k] >= M.instanceMatrix.count) return; o.position.set(px, terreno(px, pz) + .005, pz); o.rotation.set(0, h(px, pz, 3) * 6.28, 0); const q = 1 - Math.max(0, Math.hypot(px - x, pz - z) / r - .72) / .28; o.scale.set(e, e * (.35 + .65 * q), e); o.updateMatrix(); M.setMatrixAt(n[k], o.matrix); c.setRGB(br * (1 + .25 * (h(px, pz, 5) - .5)), br, br * .9); M.setColorAt(n[k], c); n[k]++; };
    for (let i = Math.floor((x - r) / d); i <= (x + r) / d; i++) for (let j = Math.floor((z - r) / d); j <= (z + r) / d; j++) {
      const px = (i + h(i, j, 0)) * d, pz = (j + h(i, j, 1)) * d; if (Math.hypot(px - x, pz - z) > r) continue; const cl = clase(px, pz), a = h(i, j, 2);
      if (cl === 9) { const m = Math.sin(px * .31) * Math.cos(pz * .27) + Math.sin(px * .11 + pz * .17); pon(0, px, pz, .8 + a * .9, .8 + .3 * h(i, j, 4)); if (a > .955 - .03 * m) pon(1, px, pz, .5 + h(i, j, 6) * .8, .85); if (a < .014 + .012 * m) pon(2, px, pz, .7 + h(i, j, 6), .95); }
      else if (cl === 10 && a > .7) pon(a > .9 ? 1 : 0, px, pz, .7 + a * .5, .95); else if ((cl === 5 || cl === 7 || cl === 6 || cl === 14) && a > .982) { const w = [[.7, 0], [-.7, 0], [0, .7], [0, -.7]].some(([u, v]) => { const q = clase(px + u, pz + v); return q === 12 || q === 9; }); if (w) pon(a > .992 ? 2 : 1, px, pz, .35 + h(i, j, 6) * .6, .85); }
      else if (cl === 0 && a > .9) pon(3, px, pz, .8, .9);
    }
    this.t.forEach((M, k) => { M.count = n[k]; M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; });
  }
}

let rec; // recursos comunes a todas las zonas
export async function recursosArboles(renderer) {
  if (rec) return rec; const B = 'g/ar/', [J, t] = await Promise.all([json(B + 'arb.json'), caja(B + 'g.png')]), H = new Capas(renderer, MEM.chico ? 512 : 1024, 9, { repetir: false, aniso: 4 }), C = new Capas(renderer, MEM.chico ? 256 : 512, J.cortezas);
  await porTandas([...Array(9)], async (_, i) => H.poner(i, await imagen(`${B}h${i}.webp`))); await porTandas([...Array(J.cortezas)], async (_, i) => C.poner(i, await imagen(`${B}c${i}.webp`))); H.mips(); C.mips();
  const G = JUEGOS.map(n => [construir(n, t, J, false), construir(n, t, J, true)]);
  // estampas: ocho lados de cada árbol
  const L = 256, W = 8, rt = new THREE.WebGLRenderTarget(L * W, L * JUEGOS.length, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }), es = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -5, 5);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uHojas: { value: H.tex }, uCorteza: { value: C.tex } }, vertexShader: 'attribute vec4 aX; attribute vec3 aT; varying vec2 vU; varying vec4 vX; varying vec3 vT; void main(){ vU = uv; vX = vec4(aX.xy, aX.z / 255., 0.); vT = aT * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp sampler2DArray; ' + HOJA_F + 'void main(){ vec4 t; if (vX.y > .5) { t = texture(uHojas, vec3(vU, floor(vX.x + .5)), -1.); if (t.a < .35) discard; } else t = texture(uCorteza, vec3(vU, floor(vX.x + .5))); gl_FragColor = vec4(pow(t.rgb * vT * vX.z, vec3(.4545)), 1.); }' });
  const med = [], ant = renderer.getRenderTarget(), auto = renderer.autoClear, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setRenderTarget(rt); renderer.setClearColor(0x46502f, 0); renderer.clear(); renderer.autoClear = false;
  G.forEach(([g], j) => { const p = g.attributes.position; let w = 0, h = 0; for (let i = 0; i < p.count; i++) { w = Math.max(w, Math.hypot(p.getX(i), p.getZ(i))); h = Math.max(h, p.getY(i)); } w = Math.min(w, .75); med.push([w, h]); const o = new THREE.Mesh(g, m); es.clear(); es.add(o); cam.left = -w; cam.right = w; cam.bottom = 0; cam.top = h; cam.updateProjectionMatrix(); for (let a = 0; a < W; a++) { const f = a / W * 6.28318; cam.position.set(Math.sin(f), 0, Math.cos(f)); cam.lookAt(0, 0, 0); rt.viewport.set(a * L, j * L, L, L); rt.scissor.set(a * L, j * L, L, L); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(es, cam); } });
  rt.scissorTest = false; rt.viewport.set(0, 0, L * W, L * JUEGOS.length); renderer.setRenderTarget(ant); renderer.autoClear = auto; renderer.setClearColor(cc, ca); rt.texture.colorSpace = THREE.NoColorSpace;
  return rec = { H, C, G, med, est: rt.texture };
}

export class Bosque {
  constructor(escena, tabla, r, cal = 2) {
    const p = tabla('arb'), h = tabla('arh'), N = this.N = p.n; this.x = new Float32Array(N); this.z = new Float32Array(N); this.y = new Float32Array(N); this.h = new Float32Array(N); this.g = new Uint8Array(N); this.sd = new Float32Array(N); this.r = r; this.cal = cal; this.malla = new Map(); this.u = [1e9, 0, 0];
    for (let i = 0; i < N; i++) { let x = p[0][i] / 32, z = p[1][i] / 32; const e = h[1][i], a = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1; this.x[i] = x; this.z[i] = z; this.y[i] = terreno(x, z) - .06; this.h[i] = h[0][i] / 6 * (e === 7 ? 1 : 1) * (.94 + .14 * a); this.sd[i] = a; const v = VAR[e]; this.g[i] = v[(a * 97 | 0) % v.length]; // andén del hotel: solo quedan los dos árboles que se ven en las fotos
      { const d = alCanal(x, z); if (Math.abs(d) < 4.7) { z += ((d < 0 ? -1 : 1) * (4.8 + .7 * a) - d) / coseno(x); this.z[i] = z; this.y[i] = terreno(x, z) - .1; } } // ningún árbol crece dentro del concreto
      if (x > -322 && x < -186 && z > -294 && z < -276.5 && z < -277.25 + .1054 * (x + 185) + .3) { if (Math.abs(x + 234.4) < .3) { x = -241.2; z = -284.3; this.h[i] = 6.8; this.g[i] = 5; } else if (Math.abs(x + 300) < .3) { z = -291.6; this.h[i] = 6; this.g[i] = 4; } else if (this.h[i] < 5) { x = 9e3; z = 9e3; this.h[i] = .01; } this.x[i] = x; this.z[i] = z; this.y[i] = x > 8e3 ? -50 : terreno(x, z) - .06; }
      const k = Math.floor(x / 8) * 4096 + Math.floor(z / 8); let l = this.malla.get(k); if (!l) this.malla.set(k, l = []); l.push(i); }
    this.D = cal > 1 ? [48, 135, 1300] : cal > 0 ? [30, 90, 900] : [18, 60, 600]; const cap = cal > 1 ? [150, 620] : cal > 0 ? [70, 300] : [30, 140]; const mat = materialArbol(r.H.tex, r.C.tex);
    this.m = [0, 1].map(l => JUEGOS.map((_, j) => { const o = new THREE.InstancedMesh(r.G[j][l], mat, cap[l]); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap[l] * 3), 3); o.frustumCulled = false; o.castShadow = l === 0; o.receiveShadow = true; o.count = 0; o.renderOrder = 4; escena.add(o); return o; }));
    if (this.cal > 0) { const q = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); q.onBeforeCompile = s => { s.uniforms.uHojas = { value: r.H.tex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aX; varying vec2 vU; varying vec4 vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = uv; vX = aX;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uHojas; varying vec2 vU; varying vec4 vX;').replace('#include <map_fragment>', 'if (vX.y > .5 && texture(uHojas, vec3(vU, floor(vX.x + .5))).a < .4) discard;'); }; this.m[0].forEach(o => { o.customDepthMaterial = q; }); }
    // estampas
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 2, 1, 3]); this.nl = Math.min(N, 16000);
    this.eA = new THREE.InstancedBufferAttribute(new Float32Array(this.nl * 4), 4); this.eB = new THREE.InstancedBufferAttribute(new Float32Array(this.nl * 4), 4); g.setAttribute('eA', this.eA); g.setAttribute('eB', this.eB); g.instanceCount = 0; this.ge = g;
    const me = parchar(new THREE.MeshStandardMaterial({ roughness: .9, alphaToCoverage: true }), { clave: 'estampa', uni: { uEst: { value: r.est } }, vCab: 'attribute vec4 eA; attribute vec4 eB; varying vec2 vU; varying vec4 vE; varying vec3 vR;',
      vPos: `vec3 ha = cameraPosition - eA.xyz; ha.y = 0.; ha = normalize(ha); vec3 de = vec3(ha.z, 0., -ha.x); transformed = eA.xyz + de * position.x * eB.x * eA.w + vec3(0., position.y * eB.y * eA.w, 0.); float an = atan(ha.x, ha.z) - eB.w; vE = vec4(floor(fract(an / 6.2831853 + .0625) * 8.), eB.z, position.x, eB.w); vU = uv; vR = de; transformedNormal = (viewMatrix * vec4(ha, 0.)).xyz; vNormal = normalize(transformedNormal);`,
      fCab: 'uniform sampler2D uEst; varying vec2 vU; varying vec4 vE; varying vec3 vR;',
      color: `vec2 q = (vec2(vE.x, vE.y) + clamp(vU, .004, .996)) / vec2(8., ${JUEGOS.length}.); vec4 t = texture2D(uEst, q); t.rgb = min(t.rgb / max(t.a, .12), vec3(1.)); vec2 px = fwidth(vU) * 256.; float lod = max(0., log2(max(px.x, px.y))); t.a *= 1. + lod * .16; float a = clamp((t.a - .45) / max(fwidth(t.a), .1) + .5, 0., 1.); if (a < .1) discard; diffuseColor = vec4(pow(t.rgb, vec3(2.2)) * (.86 + .3 * fract(vE.w * 7.3)), a);`,
      normal: 'normal = normalize((viewMatrix * vec4(normalize(vR * vE.z * .8 + inverseTransformDirection(vNormal, viewMatrix) * .6 + vec3(0., .3 + .7 * vU.y, 0.)), 0.)).xyz);', emision: 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.05, .06, .03) * (1.2 - uNoche);', ao: 'reflectedLight.indirectSpecular *= .1; reflectedLight.directSpecular *= .25;' });
    this.est = new THREE.Mesh(g, me); this.est.frustumCulled = false; this.est.renderOrder = 5; escena.add(this.est);
    this.matas = cal > 0 ? new Matas(escena, r.H.tex, cal > 1 ? 5200 : 1800) : null;
  }
  // troncos cercanos para choques: llama f(x, z, radio)
  troncos(x, z, f) { const a = Math.floor(x / 8), b = Math.floor(z / 8); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = this.malla.get((a + i) * 4096 + b + j); if (l) for (const q of l) if (this.h[q] > 2.4) f(this.x[q], this.z[q], Math.min(.5, .1 + this.h[q] * .016)); } }
  paso(cam, forzar) {
    const c = cam.position, d = this._d ||= new V3(); const cf = mirada(cam, d, .35), an = Math.atan2(d.x, d.z), da = Math.abs(((an - this.u[2] + 9.4248) % 6.2832) - 3.1416); if (!forzar && Math.hypot(c.x - this.u[0], c.z - this.u[1]) < 3 && da < .12) return; this.u = [c.x, c.z, an];
    const D = this.D, n = [new Int32Array(JUEGOS.length), new Int32Array(JUEGOS.length)], o = this._o ||= new THREE.Object3D(), k = this._k ||= new THREE.Color(), dl = Math.hypot(d.x, d.z) || 1; let e = 0; const A = this.eA.array, B = this.eB.array;
    for (let i = 0; i < this.N; i++) {
      const x = this.x[i] - c.x, z = this.z[i] - c.z, rh = Math.hypot(x, z), h = this.h[i]; if (rh > D[2] || h < 1.5 && rh > 160) continue; if (rh > 26 && (x * d.x + z * d.z) / (rh * dl) < cf) continue; const r = Math.hypot(rh, Math.max(0, c.y - this.y[i] - 10)) / LOD.f; const g = this.g[i], q = r / Math.max(.6, Math.min(1.35, h / 8)); let l = q < D[0] ? 0 : q < D[1] ? 1 : 2;
      if (l < 2 && n[l][g] >= this.m[l][g].instanceMatrix.count) l = n[1][g] < this.m[1][g].instanceMatrix.count ? 1 : 2;
      if (l < 2) { const M = this.m[l][g], s = this.sd[i], w = h * RX[g] * (.88 + .3 * s); o.position.set(this.x[i], this.y[i], this.z[i]); o.rotation.set(0, s * 40, 0); o.scale.set(w, h, w); o.updateMatrix(); M.setMatrixAt(n[l][g], o.matrix); const v = .84 + .34 * ((s * 31) % 1), t = ((s * 57) % 1 - .5) * .16; k.setRGB(v * (1 + t), v, v * (1 - t * .5)); M.setColorAt(n[l][g]++, k); }
      else if (e < this.nl) { const m = this.r.med[g]; A[e * 4] = this.x[i]; A[e * 4 + 1] = this.y[i]; A[e * 4 + 2] = this.z[i]; A[e * 4 + 3] = h; B[e * 4] = m[0] * RX[g]; B[e * 4 + 1] = m[1]; B[e * 4 + 2] = g; B[e * 4 + 3] = this.sd[i] * 6.2832; e++; }
    }
    for (const l of [0, 1]) this.m[l].forEach((M, g) => { M.count = n[l][g]; if (M.count) { M.instanceMatrix.clearUpdateRanges(); M.instanceMatrix.addUpdateRange(0, M.count * 16); M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; } }); this.ge.instanceCount = e; this.eA.needsUpdate = this.eB.needsUpdate = true; this.matas?.paso(c.x, c.z);
  }
}
