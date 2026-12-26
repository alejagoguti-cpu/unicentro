// Plantas escaneadas (Poly Haven, CC0): dos materas completas y ramas sueltas con las que se arman jardineras, setos y arbustos.
import * as THREE from 'three';
import { caja, json, imagen, textura } from './datos.js';
import { parchar } from './luz.js';

const V3 = THREE.Vector3, ARR = new V3(0, 1, 0);
const hoja = tex => parchar(new THREE.MeshStandardMaterial({ map: tex, roughness: .62, vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true }), { clave: 'planta', vCab: 'uniform float uLluvia;', vPos: '{ float bz_ = sin(uT * 1.5 + position.x * 2.1 + position.y * 3.) * .5 + sin(uT * 2.7 + position.z * 3.3) * .5; transformed.xz += bz_ * .006 * (.4 + uLluvia); }', color: 'diffuseColor.rgb *= .86 + .3 * vn(vW.xz * 2.3 + vW.yy * 3.); { float lo_ = max(0., log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 1024.)); diffuseColor.a *= 1. + .32 * lo_; float fa = clamp((diffuseColor.a - .42) / max(fwidth(diffuseColor.a), .08) + .5, 0., 1.); if (fa < .08) discard; diffuseColor.a = fa; }', rugosidad: 'roughnessFactor = mix(roughnessFactor, .4, uMojado * .6);', emision: 'totalEmissiveRadiance += diffuseColor.rgb * .04;' });

export async function recursosPlantas() {
  const [J, t, ...im] = await Promise.all([json('g/pl/pl.json'), caja('g/pl/g.png'), ...[0, 1, 2, 3].map(i => imagen(`g/pl/${i}.webp`))]), m = im.map(i => hoja(textura(i)));
  const D = J.map((o, q) => (o.t < 2 ? [0, 1] : [0, 1, 2]).map(l => { const p = t(`${q}p${l}`), n = t(`${q}n${l}`), u = t(`${q}u${l}`), i = t(`${q}i${l}`)[0], N = p.n, P = new Float32Array(N * 3), M = new Float32Array(N * 3), W = new Float32Array(N * 2); for (let k = 0; k < N; k++) { for (let c = 0; c < 3; c++) { P[k * 3 + c] = p[c][k] / 32000 * o.e; M[k * 3 + c] = n[c][k] / 127; } W[k * 2] = u[0][k] / 65535; W[k * 2 + 1] = u[1][k] / 65535; } return { P, M, W, I: i, N }; }));
  return new Plantas(D, m);
}

class Plantas {
  constructor(D, m) { this.D = D; [this.m1, this.m2, this.rama, this.flor] = m; this.s = 1; }
  az() { const v = Math.sin(this.s++ * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); }
  // une ramas: L = [[tipo, x, y, z, nx, ny, nz, escala, luz]]
  junta(L, l, tinte = [1, 1, 1]) {
    let nv = 0, ni = 0; for (const e of L) { nv += this.D[e[0]][l].N; ni += this.D[e[0]][l].I.length; }
    const P = new Float32Array(nv * 3), M = new Float32Array(nv * 3), W = new Float32Array(nv * 2), C = new Float32Array(nv * 4), I = new Uint32Array(ni), q = new THREE.Quaternion(), g = new THREE.Quaternion(), d = new V3(), v = new V3(); let a = 0, b = 0;
    for (const [k, x, y, z, nx, ny, nz, s, luz = 1] of L) {
      const G = this.D[k][l]; d.set(nx, ny, nz).normalize(); q.setFromUnitVectors(ARR, d).multiply(g.setFromAxisAngle(ARR, this.az() * 6.2832)); const c = .84 + .32 * this.az(), am = 1 + .16 * (this.az() - .35), H = .3 * s;
      for (let i = 0; i < G.N; i++) { v.fromArray(G.P, i * 3).multiplyScalar(s); const al = v.y; v.applyQuaternion(q); P[(a + i) * 3] = v.x + x; P[(a + i) * 3 + 1] = v.y + y; P[(a + i) * 3 + 2] = v.z + z; v.fromArray(G.M, i * 3).applyQuaternion(q).addScaledVector(d, .55).normalize(); v.toArray(M, (a + i) * 3); W[(a + i) * 2] = G.W[i * 2]; W[(a + i) * 2 + 1] = G.W[i * 2 + 1]; const h = luz * c * (.5 + .5 * Math.min(1, al / H * 1.3)); C[(a + i) * 4] = tinte[0] * h * am; C[(a + i) * 4 + 1] = tinte[1] * h; C[(a + i) * 4 + 2] = tinte[2] * h; C[(a + i) * 4 + 3] = 1; }
      for (let i = 0; i < G.I.length; i++) I[b + i] = G.I[i] + a; a += G.N; b += G.I.length;
    }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(M, 3)); o.setAttribute('uv', new THREE.BufferAttribute(W, 2)); o.setAttribute('color', new THREE.BufferAttribute(C, 4)); o.setIndex(new THREE.BufferAttribute(I, 1)); return o;
  }
  sola(k, l) { return this.junta([[k, 0, 0, 0, 0, 1, 0, 1, 1]], l); } // matera completa
  tipo(flor) { return flor ? 6 + (this.az() * 2 | 0) : 2 + (this.az() * 4 | 0); }
  // jardinera: ramas que salen de una franja w × d y se abren hacia afuera
  franja(w, d, n, l, { s = 1, flor = false, caida = .5, tinte, y = 0, z = 0 } = {}) { const L = []; for (let i = 0; i < n; i++) { const u = ((i + this.az()) / n - .5), v = this.az() - .5; L.push([this.tipo(flor), u * w, y - .03, z + v * d, u * 1.1 + (this.az() - .5) * .9, 1, v * 2 * caida + (this.az() - .5) * .5, s * (.75 + .5 * this.az()), .9 + .25 * this.az()]); } return this.junta(L, l, tinte); }
  // corona alrededor de un centro
  corona(r0, r1, n, l, { s = 1, flor = false, tinte } = {}) { const L = []; for (let i = 0; i < n; i++) { const w = (i + this.az()) / n * 6.2832, R = r0 + (r1 - r0) * this.az(), k = (R - r0) / (r1 - r0) - .4; L.push([this.tipo(flor), Math.sin(w) * R, -.02, Math.cos(w) * R, Math.sin(w) * k * .9 + (this.az() - .5) * .6, 1, Math.cos(w) * k * .9 + (this.az() - .5) * .6, s * (.75 + .5 * this.az())]); } return this.junta(L, l, tinte); }
  // arbusto: ramas repartidas en un elipsoide de radio R entre y0 e y0 + alto
  copa(R, y0, alto, n, l, { s = 1, tinte } = {}) { const L = [], b = alto / 2, e = .2 * s; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, w = i * 2.39996, r = Math.sqrt(1 - y * y), k = (.62 + .38 * this.az()), nx = Math.sin(w) * r, nz = Math.cos(w) * r; L.push([this.tipo(), nx * Math.max(.02, R - e) * k, y0 + b + y * Math.max(.02, b - e) * k, nz * Math.max(.02, R - e) * k, nx, y + .45, nz, s * (.8 + .4 * this.az()), (.5 + .28 * (y + 1)) * (.55 + .5 * k)]); } return this.junta(L, l, tinte); }
  // seto recortado: cara superior y dos caras largas de una caja w × h × d que nace en y0
  seto(w, h, d, y0, n, l, { s = 1, tinte } = {}) { const L = [], e = .17 * s, A = w * d, B = w * h, T = A + 2 * B; for (let i = 0; i < n; i++) { const k = this.az() * T, u = ((i * .61803) % 1 - .5) * w; if (k < A) L.push([this.tipo(), u, y0 + h - e, (this.az() - .5) * d * .8, (this.az() - .5) * .8, 1, (this.az() - .5) * .8, s, 1.05]); else { const c = k < A + B ? 1 : -1, y = this.az(); L.push([this.tipo(), u, y0 + y * (h - e), c * (d / 2 - e * .8), (this.az() - .5) * .8, .7, c, s, .5 + .5 * y]); } } return this.junta(L, l, tinte); }
}
