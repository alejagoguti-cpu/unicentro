// Arquitectura con medidas: muros con vanos y derrames, carpintería, vidrios con interior, barandas, cornisas y cubiertas de teja de barro.
import * as THREE from 'three';
import { U, parchar } from './luz.js';
import { Pieza } from './piezas.js';

const V3 = THREE.Vector3;
export const az = (a, b = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + 4.1) * 43758.5453; return s - Math.floor(s); };

class Buf { // malla con dos atributos libres por vértice
  constructor() { this.p = []; this.n = []; this.a = []; this.b = []; this.c = []; this.i = []; }
  cuad(P, n, A, B, C) { const o = this.p.length / 3; for (let k = 0; k < 4; k++) { this.p.push(...P[k]); this.n.push(...n); this.a.push(...A[k]); this.b.push(...B); this.c.push(...C); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  geo() { const g = new THREE.BufferGeometry(), f = (n, v, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, k)); f('position', this.p, 3); f('normal', this.n, 3); f('aA', this.a, 4); f('aB', this.b, 4); f('color', this.c, 3); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

// ——— un plano de fachada: u a lo largo (de izquierda a derecha visto desde la calle), v = altura absoluta, w hacia afuera ———
export class Frente {
  constructor(o, a, b, col = o.col) { this.o = o; const dx = b[0] - a[0], dz = b[1] - a[1]; this.L = Math.hypot(dx, dz); this.d = [dx / this.L, dz / this.L]; this.n = [-this.d[1], this.d[0]]; this.a = a; this.b = b; this.an = Math.atan2(this.n[0], this.n[1]); this.col = col; this.du = az(a[0], a[1]) * 7; }
  P(u, v, w = 0) { return [this.a[0] + this.d[0] * u + this.n[0] * w, v, this.a[1] + this.d[1] * u + this.n[1] * w]; }
  // muro entre u0..u1 y v0..v1 en el plano w; vanos = {a, b, c, d, h}: u, u, v, v, hondo; sar = franjas de ladrillo parado [u0, u1, v0, v1]
  muro(u0, u1, v0, v1, { w = 0, vanos = [], sar = [], tipo = 0, sombra = 0 } = {}) {
    const cl = (x, a, b) => Math.max(a, Math.min(b, x)), un = (L, a, b) => [...new Set([a, b, ...L.map(x => +cl(x, a, b).toFixed(3))])].sort((p, q) => p - q), V = vanos.filter(q => q.b > u0 && q.a < u1 && q.d > v0 && q.c < v1), S = sar.filter(q => q[1] > u0 && q[0] < u1 && q[3] > v0 && q[2] < v1);
    const X = un([...V.flatMap(q => [q.a, q.b]), ...S.flatMap(q => [q[0], q[1]])], u0, u1), Y = un([...V.flatMap(q => [q.c, q.d]), ...S.flatMap(q => [q[2], q[3]]), ...(sombra ? [v1 - sombra] : [])], v0, v1), n = [this.n[0], 0, this.n[1]];
    for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < X.length; i++) { const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; if (V.some(q => x > q.a && x < q.b && y > q.c && y < q.d)) continue; const t = S.some(q => x > q[0] && x < q[1] && y > q[2] && y < q[3]) ? 1 : tipo, s = v => sombra ? (v >= v1 - .01 ? .42 : 1) : 1; this.o.lad.cuad([this.P(X[i], Y[j], w), this.P(X[i + 1], Y[j], w), this.P(X[i + 1], Y[j + 1], w), this.P(X[i], Y[j + 1], w)], n, [[X[i] + this.du, Y[j], 0, s(Y[j])], [X[i + 1] + this.du, Y[j], 0, s(Y[j])], [X[i + 1] + this.du, Y[j + 1], 0, s(Y[j + 1])], [X[i] + this.du, Y[j + 1], 0, s(Y[j + 1])]], [t, az(this.a[0], this.a[1]), 0, 0], this.col); }
    for (const q of V) this.derrame(q, w, tipo); return this;
  }
  derrame(q, w = 0, tipo = 0) { // caras interiores del vano
    const { a, b, c, d, h = .16 } = q, D = this.d, L = this.o.lad, B = [tipo, .5, 0, 0], f = (P, n, A, bb = B) => L.cuad(P, n, A, bb, this.col), u = this.du;
    f([this.P(a, c, w), this.P(a, c, w - h), this.P(a, d, w - h), this.P(a, d, w)], [D[0], 0, D[1]], [[u, c, 0, .9], [u + h, c, 0, .55], [u + h, d, 0, .5], [u, d, 0, .85]]);
    f([this.P(b, c, w - h), this.P(b, c, w), this.P(b, d, w), this.P(b, d, w - h)], [-D[0], 0, -D[1]], [[u + h, c, 0, .55], [u, c, 0, .9], [u, d, 0, .85], [u + h, d, 0, .5]]);
    f([this.P(a, d, w - h), this.P(b, d, w - h), this.P(b, d, w), this.P(a, d, w)], [0, -1, 0], [[a, 0, 0, .4], [b, 0, 0, .4], [b, h, 0, .7], [a, h, 0, .7]], [1, .5, 0, 0]);
    f([this.P(a, c, w), this.P(b, c, w), this.P(b, c + .02, w - h), this.P(a, c + .02, w - h)], [0, 1, 0], [[a, 0, 0, .95], [b, 0, 0, .95], [b, h, 0, .6], [a, h, 0, .6]], [1, .5, 0, 0]);
  }
  // prisma de ladrillo adosado al plano (faja, pilastra, antepecho): caras frontal, arriba, abajo y costados
  prisma(u0, u1, v0, v1, w0, w1, { tipo = 0, col = this.col, abajo = 1, buf = this.o.lad, lados = 3 } = {}) {
    const D = this.d, N = this.n, u = this.du, B = [tipo, az(u0, v0), 0, 0], f = (P, n, A, b = B) => buf.cuad(P, n, A, b, col), t = w1 - w0;
    f([this.P(u0, v0, w1), this.P(u1, v0, w1), this.P(u1, v1, w1), this.P(u0, v1, w1)], [N[0], 0, N[1]], [[u0 + u, v0, 0, 1], [u1 + u, v0, 0, 1], [u1 + u, v1, 0, 1], [u0 + u, v1, 0, 1]]);
    if (lados & 1) f([this.P(u0, v0, w0), this.P(u0, v0, w1), this.P(u0, v1, w1), this.P(u0, v1, w0)], [-D[0], 0, -D[1]], [[u, v0, 0, .8], [u + t, v0, 0, 1], [u + t, v1, 0, 1], [u, v1, 0, .8]]);
    if (lados & 2) f([this.P(u1, v0, w1), this.P(u1, v0, w0), this.P(u1, v1, w0), this.P(u1, v1, w1)], [D[0], 0, D[1]], [[u + t, v0, 0, 1], [u, v0, 0, .8], [u, v1, 0, .8], [u + t, v1, 0, 1]]);
    f([this.P(u0, v1, w1), this.P(u1, v1, w1), this.P(u1, v1, w0), this.P(u0, v1, w0)], [0, 1, 0], [[u0, 0, 0, 1], [u1, 0, 0, 1], [u1, t, 0, .8], [u0, t, 0, .8]], [buf === this.o.lad && tipo < 2 ? 1 : tipo, .5, 0, 0]);
    if (abajo) f([this.P(u0, v0, w0), this.P(u1, v0, w0), this.P(u1, v0, w1), this.P(u0, v0, w1)], [0, -1, 0], [[u0, 0, 0, .35], [u1, 0, 0, .35], [u1, t, 0, .6], [u0, t, 0, .6]], [buf === this.o.lad && tipo < 2 ? 1 : tipo, .5, 0, 0]); return this;
  }
  barra(u0, u1, v0, v1, w0, w1) { this.o.caja(this, u0, u1, v0, v1, w0, w1); return this; }
  // vidrio: rectángulo en el plano w; cor = 0 persiana, 1 velo plisado, 2 cortinas abiertas, 3 sin cortina; cuarto = [u0, u1, v0, v1] de la habitación
  vidrio(a, b, c, d, w, { cor = 0, sem = az(a + this.a[0], c), q = [a, b, c, d], fondo = 4.2, luz = 0 } = {}) { const A = (u, v) => [u - q[0], v - q[2], q[1] - q[0], q[3] - q[2]]; this.o.vid.cuad([this.P(a, c, w), this.P(b, c, w), this.P(b, d, w), this.P(a, d, w)], [this.n[0], 0, this.n[1]], [A(a, c), A(b, c), A(b, d), A(a, d)], [cor, sem, fondo, luz], [1, 1, 1]); return this; }
  // ventana corriente: marco, parteluces en u (fracciones) y travesaños en v (metros desde abajo)
  ventana(q, { par = [.5], tra = [], cor = 0, w = 0, g = .055, sem, fondo, luz, seg = false } = {}) {
    const { a, b, c, d, h = .16 } = q, W = w - h, o = this.o; sem ??= az(a * 1.7 + this.a[0], c + this.a[1]); if (o.fino > 0) { o.tMarco(); this.barra(a, b, d - g, d, W - .02, W + .05); this.barra(a, b, c, c + g, W - .02, W + .06); this.barra(a, a + g, c, d, W - .02, W + .05); this.barra(b - g, b, c, d, W - .02, W + .05); for (const p of par) { const u = a + (b - a) * p; this.barra(u - g * .6, u + g * .6, c, d, W - .02, W + .045); } for (const t of tra) this.barra(a, b, c + t - g * .45, c + t + g * .45, W - .02, W + .045); }
    if (seg) { const U_ = [a, ...par.map(p => a + (b - a) * p), b]; for (let i = 0; i + 1 < U_.length; i++) this.vidrio(U_[i], U_[i + 1], c, d, W + (i % 2) * .012, { cor, sem: az(sem * 91 + i), fondo, luz }); } else this.vidrio(a, b, c, d, W, { cor, sem, fondo, luz }); return this;
  }
  grupo(u, v, w, f) { const p = this.P(u, v, w); this.o.M.grupo(p[0], p[1], p[2], this.an, f); return this; }
}

export class Obra {
  constructor(S, { col = [.40, .165, .088], fino = 1 } = {}) { this.S = S; this.lad = new Buf(); this.vid = new Buf(); this.tej = new Buf(); this.M = new Pieza(); this.col = col; this.fino = fino; this.P = {}; }
  frente(a, b, col) { return new Frente(this, a, b, col); }
  tMarco() { this.M.tono('#231f1d', .42, .25, .35); } tMadera() { this.M.tono('#4a2a1c', .66, 0, .5); } tHierro() { this.M.tono('#17181b', .46, .5, .45, -.04); }
  // caja sin chaflán (5 caras visibles), más liviana que Pieza.caja para carpintería repetida
  caja(F, u0, u1, v0, v1, w0, w1) { const M = this.M, D = F.d, N = F.n; M.en(); const c = (P, n) => { const k = P.map(p => M.v(...p, ...n)); M.t(k[0], k[1], k[2], k[0], k[2], k[3]); }, p = (u, v, w) => F.P(u, v, w); c([p(u0, v0, w1), p(u1, v0, w1), p(u1, v1, w1), p(u0, v1, w1)], [N[0], 0, N[1]]); c([p(u0, v0, w0), p(u0, v0, w1), p(u0, v1, w1), p(u0, v1, w0)], [-D[0], 0, -D[1]]); c([p(u1, v0, w1), p(u1, v0, w0), p(u1, v1, w0), p(u1, v1, w1)], [D[0], 0, D[1]]); c([p(u0, v1, w1), p(u1, v1, w1), p(u1, v1, w0), p(u0, v1, w0)], [0, 1, 0]); c([p(u0, v0, w0), p(u1, v0, w0), p(u1, v0, w1), p(u0, v0, w1)], [0, -1, 0]); }
  poner(k, p) { (this.P[k] ||= []).push(p); }
  // cara horizontal o inclinada en el material de ladrillo o en losa: puntos [x, y, z]
  losa(P, { tipo = 3, col = [.34, .32, .29], arriba = 1, ao = 1 } = {}) { const t = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(p[0], p[2])), []), L = this.lad, o = L.p.length / 3; P.forEach(p => { L.p.push(...p); L.n.push(0, arriba ? 1 : -1, 0); L.a.push(p[0], p[2], 0, ao); L.b.push(tipo, .5, 0, 0); L.c.push(...col); }); for (const [a, b, c] of t) { const s = (P[b][0] - P[a][0]) * (P[c][2] - P[a][2]) - (P[c][0] - P[a][0]) * (P[b][2] - P[a][2]); (s < 0) === !!arriba ? L.i.push(o + a, o + b, o + c) : L.i.push(o + a, o + c, o + b); } return this; }

  // faldón de teja de barro: r = anillos [[x, y, z]…] (el primero es el borde), n = dirección de la caída, t = pendiente
  faldon(r, n, t, paso = .205) {
    const B = this.tej, sx = -n[1], sz = n[0], S = p => p[0] * sx + p[2] * sz, R = p => p[0] * n[0] + p[2] * n[1], q0 = r[0][0], y0 = q0[1] + t * R(q0), co = Math.hypot(1, t), A = [], f = [0, .15, .28, .5, .72, .85, 1], hh = [0, .010, .034, .072, .034, .010, 0]; let mn = 1e9, mx = -1e9; for (const p of r[0]) { mn = Math.min(mn, S(p)); mx = Math.max(mx, S(p)); } for (const h of r) for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; A.push([S(a), R(a), S(b), R(b)]); }
    const cortes = s => { const o = []; for (const [a, ra, b, rb] of A) if (a <= s !== b <= s) o.push(ra + (rb - ra) * (s - a) / (b - a)); return o.sort((a, b) => a - b); }, nn = f.map((_, k) => { const d = k === 0 || k === 6 ? 0 : (hh[k + 1] - hh[k - 1]) / ((f[k + 1] - f[k - 1]) * paso); return new V3(n[0] * t - sx * d, 1, n[1] * t - sz * d).normalize(); });
    for (let c = Math.floor(mn / paso); c * paso < mx; c++) {
      const L = f.map(q => { const s = Math.max(mn + 1e-4, Math.min(mx - 1e-4, (c + q) * paso)); return [s, cortes(s)]; }), m = L[3][1].length; for (let g = 0; g + 1 < m; g += 2) {
        const E = L.map(([s, k]) => k.length === m ? [s, k[g], k[g + 1]] : [s, L[3][1][g], L[3][1][g + 1]]); if (E[3][2] - E[3][1] < .04) continue; const o = B.p.length / 3, cs = az(c, Math.round(y0 * 7)), pr = R(q0) * 0;
        E.forEach(([s, ra, rb], k) => { for (const q of [ra, rb]) { B.p.push(sx * s + n[0] * q, y0 - t * q + hh[k] * 1, sz * s + n[1] * q); B.n.push(nn[k].x, nn[k].y, nn[k].z); B.a.push(c, f[k], (q - pr) * co, 0); B.b.push(cs, 0, 0, 0); B.c.push(1, 1, 1); } }); for (let k = 0; k < 6; k++) { const a = o + k * 2; B.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
        // boca de la teja en el borde de abajo
        const w = B.p.length / 3; for (let k = 1; k < 6; k++) { const [s, , q] = E[k]; for (const h of [hh[k], -.035]) { B.p.push(sx * s + n[0] * (q + .001), y0 - t * q + h, sz * s + n[1] * (q + .001)); B.n.push(n[0], 0, n[1]); B.a.push(c, f[k], h, 1); B.b.push(cs, 0, 0, 0); B.c.push(1, 1, 1); } } for (let k = 0; k < 4; k++) { const a = w + k * 2; B.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      }
    } return this;
  }
  cumbrera(a, b, R = .125) { // caballete: medias cañas a lo largo de cumbreras y limatesas
    const B = this.tej, A = new V3(...a), D = new V3(...b).sub(A), l = D.length(); if (l < .2) return this; D.divideScalar(l); const X = new V3(0, 1, 0).cross(D).normalize(), Y = D.clone().cross(X), o = B.p.length / 3, K = 6, cs = az(a[0], a[2]); for (let j = 0; j < 2; j++) for (let k = 0; k <= K; k++) { const w = (k / K - .5) * 2.7, s = Math.sin(w), c = Math.cos(w), p = A.clone().addScaledVector(D, j * l).addScaledVector(X, s * R).addScaledVector(Y, c * R * .8 + .01), n = X.clone().multiplyScalar(s).addScaledVector(Y, c); B.p.push(p.x, p.y, p.z); B.n.push(n.x, n.y, n.z); B.a.push(7 + Math.round(a[0] * 3), .5, j * l + cs, 0); B.b.push(cs, 0, 0, 0); B.c.push(1.03, 1, .97); } for (let k = 0; k < K; k++) B.i.push(o + k, o + k + 1, o + K + 2 + k, o + k, o + K + 2 + k, o + K + 1 + k); return this;
  }
  // alero: cielo raso claro entre viguetas oscuras, tabla de borde y canal
  alero(x0, z0, x1, z1, y, t, vuelo, { vig = 1.05, canal = true } = {}) { // (x0,z0)→(x1,z1) es el borde de la teja con el edificio a la derecha
    const F = new Frente(this, [x1, z1], [x0, z0]), g = vuelo + .25, L = F.L, k = this.fino, y1 = y - .05, sube = t * g; const L_ = this.lad, P = [F.P(0, y1 - .02, 0), F.P(L, y1 - .02, 0), F.P(Math.max(L * .5, L - g * .4), y1 + sube, -g), F.P(Math.min(L * .5, g * .4), y1 + sube, -g)]; L_.cuad([P[3], P[2], P[1], P[0]], [F.n[0] * -t, -1, F.n[1] * -t], [[0, g, 0, .42], [L, g, 0, .42], [L, 0, 0, .8], [0, 0, 0, .8]], [4, .5, 0, 0], [.46, .40, .31]);
    this.M.tono('#33211a', .7, 0, .5); if (k > 0) for (let i = 0, n = Math.max(1, Math.round(L / vig)); i <= n; i++) { const u = L * i / n, a = F.P(Math.min(L - .05, Math.max(.05, u)), y1 - .10, -.03), b = F.P(Math.min(L - .05, Math.max(.05, u)), y1 - .10 + sube, -g); this.M.en(...a.map((v, q) => (v + b[q]) / 2), F.an, Math.atan2(sube, g)).cajita(.085, .15, Math.hypot(g, sube)); } F.barra(-.02, L + .02, y1 - .10, y1 + .06, -.05, 0); if (canal) { this.M.tono('#2a2320', .5, .4, .5, -.1); F.barra(-.04, L + .04, y1 - .03, y1 + .055, 0, .10); } return this;
  }
  // entrega todo a la escena
  montar(mat) { const S = this.S, m = []; for (const [b, k] of [[this.lad, 'ladrillo'], [this.vid, 'vidrio'], [this.tej, 'teja']]) if (b.p.length) m.push(S.malla(b.geo(), mat[k], { sombra: k !== 'vidrio' })); if (this.M.p.length) m.push(S.malla(this.M)); return m; }
}
// caja simple para vigas y barrotes repetidos
Pieza.prototype.cajita = function (w, h, d) { const x = w / 2, y = h / 2, z = d / 2, c = (P, n) => { const k = P.map(p => this.v(...p, ...n)); this.t(k[0], k[1], k[2], k[0], k[2], k[3]); }; c([[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], [0, 0, 1]); c([[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]], [0, 0, -1]); c([[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]], [-1, 0, 0]); c([[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]], [1, 0, 0]); c([[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], [0, 1, 0]); c([[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]], [0, -1, 0]); return this; };

// ——— materiales ———
const LIBRE = { vCab: 'attribute vec4 aA; attribute vec4 aB; varying vec4 vA; varying vec4 vB; varying vec3 vNm;', vMundo: 'vA = aA; vB = aB; vNm = normal;' }, CAB = 'varying vec4 vA; varying vec4 vB; varying vec3 vNm;\n';
const PULSO = `float pulso(float x, float w, float d){ w = max(w, 1e-4); float a = x - w * .5, b = x + w * .5; return clamp((floor(b) * d + min(fract(b), d) - floor(a) * d - min(fract(a), d)) / w, 0., 1.); }\n`;
let mats; export const materialesObra = () => mats ||= (() => {
  // tipos: 0 soga, 1 sardinel (ladrillo parado), 2 losas de piedra, 3 placa de concreto o baldosa, 4 madera o panel, 5 pañete liso
  const muro = (clave, x) => parchar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide }), { clave, ...x, fCab: CAB + PULSO,
    color: /* glsl */`float dist = length(vW - cameraPosition), tp = floor(vB.x + .5), junta = 0., alt1 = 0., alt2 = 0.; vec3 base = vColor.rgb; float man = fbm(vA.xy * vec2(.33, .22) + vB.y * 17.), cerca_ = smoothstep(30., 6., dist);
      if (tp < 1.5) { vec2 q0 = tp > .5 ? vA.yx : vA.xy; vec2 M = vec2(.257, .0765), q = q0 / M, fw = fwidth(q0) / M; float fila = floor(q.y); q.x += .5 * mod(fila, 2.) + .09 * (h11(fila * .37 + 3.) - .5); float jh = pulso(q.y, fw.y * 1.15, .15), jv = mix(pulso(q.x, fw.x * 1.15, .046), .046, smoothstep(.45, 1., fw.y)); junta = 1. - (1. - jh) * (1. - jv);
        vec2 id = vec2(floor(q.x), fila); float r1 = h21(id + 3.7), r2 = h21(id * 1.31 + 91.), k = 1. - smoothstep(.45, 1.3, fw.y); alt1 = (r1 - .5) * k; alt2 = (r2 - .5) * k; float quem = step(.93, r2) * k; base *= (1. + .42 * alt1) * mix(vec3(1.), mix(vec3(1.10, .96, .86), vec3(.93, 1.02, 1.12), r2), k * .8) * (1. - .38 * quem);
        base *= 1. + (vn(vA.xy * 57.) - .5) * .30 * cerca_ + (vn(vA.xy * 190.) - .5) * .22 * smoothstep(9., 2., dist); base = mix(base, vec3(.38, .30, .235) * (.8 + .3 * man), junta * .82); }
      else if (tp < 2.5) { vec2 M = vec2(.9, .6), q = vA.xy / M, fw = fwidth(vA.xy) / M; float fila = floor(q.y); q.x += .5 * mod(fila, 2.); junta = 1. - (1. - pulso(q.y, fw.y, .014)) * (1. - pulso(q.x, fw.x, .010)); float r1 = h21(vec2(floor(q.x), fila)); base *= (.80 + .42 * r1) * (1. + (fbm(vA.xy * 9. + r1 * 40.) - .5) * .22); base = mix(base, base * .35, junta); }
      else if (tp < 3.5) { vec2 fw = fwidth(vA.xy); junta = 1. - (1. - pulso(vA.x / 1.2, fw.x / 1.2, .012)) * (1. - pulso(vA.y / 1.2, fw.y / 1.2, .012)); base *= .86 + .3 * fbm(vA.xy * 2.3); base = mix(base, base * .55, junta * .7); }
      else if (tp > 6.5) { vec2 M = vec2(.21, .34), q = vA.xy / M, fw = fwidth(vA.xy) / M; float col_ = floor(q.x); q.y += h11(col_ * .7 + 3.); vec2 id = vec2(col_, floor(q.y)); junta = 1. - (1. - pulso(q.y, fw.y, .03)) * (1. - pulso(q.x, fw.x, .05)); float r1 = h21(id + 2.3), r2 = h21(id * 1.7 + 31.), k7 = 1. - smoothstep(.5, 1.4, fw.x); base *= mix(vec3(1.), mix(vec3(.62, .66, .72), vec3(1.42, 1.22, 1.08), r1) * (.85 + .3 * r2), k7) * (.86 + .28 * vn(vA.xy * 23.) * cerca_); base = mix(base, base * .45, junta * .8); }
      else if (tp > 5.5) { vec2 M = vec2(1.75, 1.15), q = vA.xy / M, fw = fwidth(vA.xy) / M; junta = 1. - (1. - pulso(q.y, fw.y, .02)) * (1. - pulso(q.x, fw.x, .012)); float r1 = h21(floor(q) + 11.), k6 = 1. - smoothstep(.6, 1.6, fw.y); base = mix(vec3(.44, .47, .47), r1 < .27 ? vec3(.035, .042, .07) : r1 < .5 ? vec3(.50, .56, .55) : vec3(.62, .645, .64), k6) * (.94 + .1 * vn(vA.xy * 7.)); base = mix(base, base * .4, junta * .8); }
      else if (tp < 4.5) { float fw = fwidth(vA.x) / .14; junta = pulso(vA.x / .14, fw, .05); base *= .88 + .26 * vn(vec2(floor(vA.x / .14) * 3.1, vA.y * 1.2)); base = mix(base, base * .5, junta * .6); }
      else base *= .92 + .16 * fbm(vA.xy * 1.7);
      // mugre: chorreaduras, humedad cerca del piso, hollín
      float vert = step(.5, 1. - abs(vNm.y)), cho = smoothstep(.56, .9, vn(vec2(vA.x * 2.6 + vB.y * 9., vA.y * .11))) * smoothstep(.25, .8, vn(vec2(vA.x * .8, vA.y * .05 + 4.))); base *= mix(1., .80 + .34 * man, .8); base = mix(base, base * vec3(.60, .57, .54), cho * .42 * vert); base = mix(base, base * vec3(.62, .57, .50), smoothstep(.7, .0, gAlto) * .55 * vert); base = mix(base, base * vec3(.52, .52, .47), (1. - vert) * .4 * smoothstep(.3, .7, man)); base *= mix(1., .66, uMojado * (.35 + .5 * smoothstep(.35, .7, man)) * (1. - .5 * junta)); diffuseColor.rgb = base;`,
    rugosidad: 'roughnessFactor = mix(mix(.9, .78, step(1.5, tp) * step(tp, 2.5)), .5, uMojado * .7 * smoothstep(.4, .7, man));',
    normal: /* glsl */`if (tp < 2.5) { float ce = smoothstep(34., 9., dist); if (ce > .01) { vec3 T = normalize(abs(vNm.y) > .5 ? vec3(1., 0., 0.) : vec3(vNm.z, 0., -vNm.x)), Bt = cross(vNm, T); normal = normalize(normal + (viewMatrix * vec4(T * alt1 + Bt * alt2, 0.)).xyz * .085 * ce); float h_ = -junta + (vn(vA.xy * 57.) - .5) * .35 * smoothstep(9., 3., dist); vec2 dl = vec2(dFdx(h_), dFdy(h_)); vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), r1_ = cross(py, normal), r2_ = cross(normal, px); float dt_ = dot(px, r1_); normal = normalize(abs(dt_) * normal + sign(dt_) * (dl.x * r1_ + dl.y * r2_) * .0055 * ce); } }`,
    ao: 'cv *= vA.w;' }), lad = muro('obraLad', LIBRE), suelto = muro('obraSuelto', { vCab: 'varying vec4 vA; varying vec4 vB; varying vec3 vNm;', vMundo: 'vNm = normalize(normal); vA = vec4(abs(vNm.y) > .5 ? position.xz : vec2(dot(position.xz, normalize(vec2(vNm.z, -vNm.x) + 1e-5)), position.y), 0., 1.); vB = vec4(0., .5, 0., 0.); vColor = vec3(.50, .315, .215);' });
  const vid = parchar(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .05, metalness: 0, side: THREE.DoubleSide }), { clave: 'obraVid', ...LIBRE, fCab: CAB,
    color: /* glsl */`float dist = length(vW - cameraPosition); vec3 Nv = normalize(vNm), Tv = normalize(vec3(Nv.z, 0., -Nv.x)), Vv = normalize(vW - cameraPosition); vec3 dv = vec3(dot(Vv, Tv), Vv.y, max(-dot(Vv, Nv), .07)); vec2 pv = vA.xy, Rv = vA.zw; float cor = floor(vB.x + .5), sem = vB.y, s2 = h11(sem * 91.7 + 1.3), s3 = h11(sem * 47.1 + 7.9); vec3 cc = vec3(0.); float tap = 0., prende = step(.62, s3);
      // cortina o persiana a unos centímetros del vidrio
      if (cor < 2.5) { vec2 pc = pv + dv.xy / dv.z * (cor < .5 ? .07 : .15); float x = pc.x, borde = fwidth(pc.x); if (cor < .5) { float baja = s2 < .62 ? 0. : Rv.y * (.15 + .75 * h11(sem * 13.)); tap = smoothstep(baja - .01, baja + .01, pc.y); cc = mix(vec3(.66, .65, .58), vec3(.74, .75, .71), s3) * (.93 + .07 * sin(pc.y * 60.) * smoothstep(.02, .004, fwidth(pc.y))); cc *= .86 + .14 * smoothstep(0., .5, pc.y); }
        else { float ab = cor < 1.5 ? 1. : .20 + .16 * s2, m = min(x, Rv.x - x) / Rv.x; tap = cor < 1.5 ? 1. : smoothstep(ab + .02, ab - .01, m + .012 * sin(pc.y * 2.3 + sem * 9.)); float fr = 6.2832 / .115, pl = sin(x * fr + 1.7 * sin(x * 5.3 + sem * 30.) + .35 * sin(pc.y * 1.4 + x * 9.)); pl *= smoothstep(.06, .015, borde); cc = mix(vec3(.62, .60, .55), vec3(.72, .72, .70), s3) * (.74 + .26 * pl); }
        cc *= 1. - .35 * smoothstep(.22, 0., Rv.y - pc.y); }
      // habitación: caja con piso, cielo raso y paredes
      vec3 D3 = vec3(Rv.x + 1.4, Rv.y + .75, vB.z), p3 = vec3(pv.x + .7, pv.y + .42, 0.); vec3 t3 = vec3(((dv.x > 0. ? D3.x : 0.) - p3.x) / (abs(dv.x) < 1e-3 ? 1e-3 : dv.x), ((dv.y > 0. ? D3.y : 0.) - p3.y) / (abs(dv.y) < 1e-3 ? 1e-3 : dv.y), D3.z / dv.z); float tm = min(t3.x, min(t3.y, t3.z)); vec3 hit = p3 + dv * tm; vec3 cu = tm == t3.y ? (dv.y > 0. ? vec3(.74, .72, .67) : vec3(.20, .13, .085)) : tm == t3.x ? vec3(.58, .51, .43) : vec3(.50, .43, .36); if (tm == t3.z) { vec2 z = hit.xy / D3.xy; float pu = step(abs(z.x - .25 - .5 * s2), .12) * step(z.y, .78); cu = mix(cu, vec3(.17, .10, .065), pu); } if (tm == t3.y && dv.y > 0. && cor > 2.5) { vec2 z = abs(fract(hit.xz / vec2(1.6, 1.4)) - .5); cu += vec3(1.5, 1.35, 1.1) * step(z.x, .16) * step(z.y, .10) * .7; }
      float hon = clamp(hit.z / D3.z, 0., 1.), lu = mix(.30, .045, sqrt(hon)); float mu_ = step(.45, h11(sem * 7.7)) * smoothstep(.9, .8, hit.y); cu *= lu * (1. - .4 * mu_ * smoothstep(.6, 1.6, hit.z)); vec3 dentro = mix(cu, cc * .60, tap); diffuseColor.rgb = dentro * vec3(.86, .93, .92); vec3 noc = mix(cu / max(lu, .02) * mix(.42, .16, hon), cc * .50, tap) * vec3(1., .74, .46);`,
    rugosidad: 'roughnessFactor = .045 + .05 * vn(vW.xz * .7 + vW.y);', normal: 'normal = normalize(normal + (viewMatrix * vec4(vec3(h11(sem * 31.) - .5, (h11(sem * 57.) - .5) * 1.2, h11(sem * 73.) - .5) * .016 + (vec3(vn(vA.xy * 1.3 + sem * 40.), vn(vA.xy * 1.1 + 9. + sem * 20.), vn(vA.yx * 1.2 + 5.)) - .5) * .022, 0.)).xyz);',
    emision: 'totalEmissiveRadiance += noc * max(prende, step(.5, vB.w)) * uNoche * 2.1;', ao: 'cv = mix(cv, vec3(1.), .35);' });
  { const f = vid.onBeforeCompile; vid.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(.105, .115, .12);'); }; }
  const tej = parchar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide }), { clave: 'obraTeja', ...LIBRE, fCab: CAB,
    color: /* glsl */`float dist = length(vW - cameraPosition), pz = vA.z / .345, fz = fwidth(pz), k = 1. - smoothstep(.35, 1.1, fz); float col_ = floor(vA.x + .5); pz += .31 * h11(col_ * .71 + vB.x * 3.); float id = floor(pz), f_ = fract(pz), r1 = h21(vec2(col_, id)), r2 = h21(vec2(id * 1.7 + 5., col_ * .9)); vec3 c = mix(vec3(.335, .128, .068), vec3(.445, .195, .108), r1 * k + .5 * (1. - k)); c = mix(c, vec3(.52, .30, .19), step(.88, r2) * k * .6); c = mix(c, vec3(.18, .085, .055), step(r2, .10) * k * .6);
      float man = fbm(vW.xz * .23 + 3.), li = smoothstep(.50, .78, fbm(vW.xz * 1.7 + col_ * .02)) ; c *= .80 + .36 * man; c = mix(c, vec3(.105, .088, .066), li * .55 * (.5 + .5 * (1. - vA.y))); float canal = smoothstep(.30, .02, min(vA.y, 1. - vA.y)); c *= mix(1., .40, canal * mix(1., .55, smoothstep(.2, 1., fz))); float bor = smoothstep(.10, .0, f_) + .5 * smoothstep(.93, 1., f_); c *= 1. - .55 * bor * k; if (vA.w > .5) { float r = length(vec2((vA.y - .5) * .205, max(vA.z, 0.) * 1.1)); c = mix(vec3(.030, .020, .016), c * 1.15, smoothstep(.046, .052, r)); } c *= mix(1., .62, uMojado); diffuseColor.rgb = c;`,
    rugosidad: 'roughnessFactor = mix(.9, .42, uMojado * .8);', normal: 'if (dist < 60.) { vec3 vn_ = (viewMatrix * vec4(normalize(vec3(vNm.x, 0., vNm.z) + 1e-4), 0.)).xyz; normal = normalize(normal + vn_ * (.13 * smoothstep(.16, 0., f_) - .02) * k + (viewMatrix * vec4(r1 - .5, 0., r2 - .5, 0.)).xyz * .10 * k); }', ao: 'cv *= mix(1., .55, canal * .8);' });
  return { ladrillo: lad, suelto, vidrio: vid, teja: tej };
})();
