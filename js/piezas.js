// Taller de piezas: sólidos de cantos redondeados, tubos y tornos unidos en una malla, con óxido, mugre y agua.
import * as THREE from 'three';
import { parchar } from './luz.js';
import { terreno } from './suelo.js';

const V3 = THREE.Vector3, M4 = THREE.Matrix4, q_ = new THREE.Quaternion(), e_ = new THREE.Euler(), s_ = new V3(), t_ = new V3(), v_ = new V3(), w_ = new V3();
const compon = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new M4().compose(t_.set(x, y, z), q_.setFromEuler(e_.set(rx, ry, rz, 'YXZ')), Array.isArray(s) ? s_.set(...s) : s_.setScalar(s));

export class Pieza {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; this.i = []; this.B = new M4(); this.T = new M4(); this.N = new THREE.Matrix3(); this.k = [.5, .5, .5]; this.q = [.8, 0, .5, 0]; }
  // color, aspereza, metal, mugre y luz propia (negativo = óxido)
  tono(c, r = .8, m = 0, d = .5, e = 0) { const k = new THREE.Color(c); this.k = [k.r, k.g, k.b]; this.q = [r, m, d, e]; return this; }
  en(x = 0, y = 0, z = 0, ry, rx, rz, s) { this.T.multiplyMatrices(this.B, compon(x, y, z, ry, rx, rz, s)); this.N.getNormalMatrix(this.T); return this; }
  grupo(x, y, z, ry, f, rx, rz, s) { const b = this.B, t = this.T; this.B = b.clone().multiply(compon(x, y, z, ry, rx, rz, s)); this.en(); f(this); this.B = b; this.T = t; this.N.getNormalMatrix(t); return this; }
  v(x, y, z, nx, ny, nz, u = 0, w = 0) { v_.set(x, y, z).applyMatrix4(this.T); w_.set(nx, ny, nz).applyMatrix3(this.N).normalize(); this.p.push(v_.x, v_.y, v_.z); this.n.push(w_.x, w_.y, w_.z); this.c.push(...this.k); this.m.push(...this.q); this.u.push(u, w); return this.p.length / 3 - 1; }
  t(...x) { this.i.push(...x); return this; }
  caja(w, h, d, b = .012) { // paralelepípedo con chaflán: las normales de las caras se funden en el canto
    const a = [w / 2, h / 2, d / 2], c = Math.min(b, a[0] * .6, a[1] * .6, a[2] * .6), id = {}, S = [-1, 1];
    for (let k = 0; k < 3; k++) for (const s of S) { const o = [(k + 1) % 3, (k + 2) % 3], q = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0], g = [0, 0, 0]; p[k] = s * a[k]; p[o[0]] = i * (a[o[0]] - c); p[o[1]] = j * (a[o[1]] - c); n[k] = s; g[k] = s; g[o[0]] = i; g[o[1]] = j; q.push(id[k + ':' + g] = this.v(...p, ...n)); } s > 0 ? this.t(q[0], q[1], q[2], q[0], q[2], q[3]) : this.t(q[0], q[2], q[1], q[0], q[3], q[2]); }
    const cara = (k, g) => id[k + ':' + g], tri = (x, y, z) => { const P = i => [this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]], A = P(x), B = P(y), C = P(z), n = [0, 1, 2].map(i => this.n[x * 3 + i] + this.n[y * 3 + i] + this.n[z * 3 + i]), u = B.map((v, i) => v - A[i]), w2 = C.map((v, i) => v - A[i]), r = (u[1] * w2[2] - u[2] * w2[1]) * n[0] + (u[2] * w2[0] - u[0] * w2[2]) * n[1] + (u[0] * w2[1] - u[1] * w2[0]) * n[2]; r >= 0 ? this.t(x, y, z) : this.t(x, z, y); };
    for (let k = 0; k < 3; k++) { const i = (k + 1) % 3, j = (k + 2) % 3; for (const s of S) for (const r of S) { const g = l => { const o = [0, 0, 0]; o[k] = l; o[i] = s; o[j] = r; return o; }, A = cara(i, g(-1)), B = cara(i, g(1)), C = cara(j, g(1)), D = cara(j, g(-1)); tri(A, B, C); tri(A, C, D); } }
    for (const x of S) for (const y of S) for (const z of S) tri(cara(0, [x, y, z]), cara(1, [x, y, z]), cara(2, [x, y, z])); return this;
  }
  torno(P, seg = 20, a0 = 0, a1 = Math.PI * 2) { // perfil [radio, altura] girado alrededor de y
    const T = P.slice(1).map((p, i) => { const dr = p[0] - P[i][0], dy = p[1] - P[i][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; }), F = [];
    P.forEach((p, i) => { const a = T[i - 1], b = T[i]; if (a && b && a[0] * b[0] + a[1] * b[1] > .72) { const l = Math.hypot(a[0] + b[0], a[1] + b[1]); F.push([p, [(a[0] + b[0]) / l, (a[1] + b[1]) / l], 1, 1]); } else { if (a) F.push([p, a, 1, 0]); if (b) F.push([p, b, 0, 1]); } });
    const R = F.map(([p, n]) => { const f = []; for (let s = 0; s <= seg; s++) { const w = a0 + (a1 - a0) * s / seg, x = Math.sin(w), z = Math.cos(w); f.push(this.v(p[0] * x, p[1], p[0] * z, n[0] * x, n[1], n[0] * z, s / seg, p[1])); } return f; });
    for (let k = 1; k < F.length; k++) if (F[k][2] && F[k - 1][3]) for (let s = 0; s < seg; s++) { const a = R[k - 1][s], b = R[k - 1][s + 1], c = R[k][s], d = R[k][s + 1]; this.t(a, b, d, a, d, c); } return this;
  }
  cil(r0, r1, h, seg = 18, b = .006) { const c = Math.min(b, h * .3, r1 * .4, r0 * .4); return this.torno([[0, 0], [r0 - c, 0], [r0, c], [r1, h - c], [r1 - c, h], [0, h]], seg); }
  tubo(P, r, seg = 8, pasos = 0, tapas = true, cerrado = false) {
    const C = P.length === 2 ? new THREE.LineCurve3(new V3(...P[0]), new V3(...P[1])) : new THREE.CatmullRomCurve3(P.map(p => new V3(...p)), cerrado, 'centripetal'), n = pasos || (P.length === 2 ? 1 : P.length * 4), f = C.computeFrenetFrames(n, cerrado), A = [];
    for (let k = 0; k <= n; k++) { const c = C.getPointAt(k / n), a = [], R = typeof r === 'function' ? r(k / n) : r; for (let s = 0; s <= seg; s++) { const w = s / seg * Math.PI * 2, x = Math.cos(w), y = Math.sin(w), N = f.normals[k], B = f.binormals[k], nx = N.x * x + B.x * y, ny = N.y * x + B.y * y, nz = N.z * x + B.z * y; a.push(this.v(c.x + nx * R, c.y + ny * R, c.z + nz * R, nx, ny, nz, s / seg, k / n)); } A.push(a); }
    for (let k = 0; k < n; k++) for (let s = 0; s < seg; s++) this.t(A[k][s], A[k][s + 1], A[k + 1][s + 1], A[k][s], A[k + 1][s + 1], A[k + 1][s]);
    if (tapas && !cerrado) for (const [k, s] of [[0, -1], [n, 1]]) { const c = C.getPointAt(k / n), T = f.tangents[k], R = typeof r === 'function' ? r(k / n) : r, o = this.v(c.x, c.y, c.z, T.x * s, T.y * s, T.z * s); let ant = -1; for (let j = 0; j <= seg; j++) { const w = j / seg * Math.PI * 2, N = f.normals[k], B = f.binormals[k], x = Math.cos(w) * R, y = Math.sin(w) * R, q = this.v(c.x + N.x * x + B.x * y, c.y + N.y * x + B.y * y, c.z + N.z * x + B.z * y, T.x * s, T.y * s, T.z * s); if (ant >= 0) s > 0 ? this.t(o, ant, q) : this.t(o, q, ant); ant = q; } } return this;
  }
  cara(A, B, C, D, uv = [0, 0, 1, 1]) { // cuadrilátero suelto, visto con A-B-C-D en sentido antihorario
    const u = B.map((x, i) => x - A[i]), w = D.map((x, i) => x - A[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], a = this.v(...A, ...n, uv[0], uv[1]), b = this.v(...B, ...n, uv[2], uv[1]), c = this.v(...C, ...n, uv[2], uv[3]), d = this.v(...D, ...n, uv[0], uv[3]); return this.t(a, b, c, a, c, d);
  }
  perfil(P, prof, b = .004) { // polígono [x, y] convexo o no, extruido en z
    const c = P.map(p => new THREE.Vector2(...p)); if (THREE.ShapeUtils.isClockWise(c)) c.reverse(); const tr = THREE.ShapeUtils.triangulateShape(c, []); for (const s of [1, -1]) { const o = c.map(p => this.v(p.x, p.y, s * prof / 2, 0, 0, s, p.x, p.y)); for (const t of tr) s > 0 ? this.t(o[t[0]], o[t[1]], o[t[2]]) : this.t(o[t[0]], o[t[2]], o[t[1]]); }
    c.forEach((p, i) => { const q = c[(i + 1) % c.length], l = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = (q.y - p.y) / l, ny = -(q.x - p.x) / l, a = this.v(p.x, p.y, prof / 2, nx, ny, 0), d = this.v(p.x, p.y, -prof / 2, nx, ny, 0), e = this.v(q.x, q.y, -prof / 2, nx, ny, 0), f = this.v(q.x, q.y, prof / 2, nx, ny, 0); this.t(a, d, e, a, e, f); }); return this;
  }
  mover(P) { this.p = this.p.map((v, i) => v + P[i % 3]); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return g; }
}

const TRI = /* glsl */`varying vec4 vM; varying vec3 vL; varying vec3 vNo; varying float vS; float tri(vec3 p){ vec3 a = abs(vNo); a = a * a * a; a /= a.x + a.y + a.z + 1e-4; return vn(p.zy) * a.x + vn(p.xz + 9.) * a.y + vn(p.xy + 23.) * a.z; }`;
const HACER = {
  vCab: 'attribute vec4 aM; varying vec4 vM; varying vec3 vL; varying vec3 vNo; varying float vS;', fCab: TRI,
  vMundo: `vM = aM; vL = position; vNo = normal; vS = 0.;\n#ifdef USE_INSTANCING\n vS = fract(dot(instanceMatrix[3].xz, vec2(.1371, .2913))); vL *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));\n#endif`,
  color: /* glsl */`float dist = length(vW - cameraPosition), cer = smoothstep(60., 14., dist); vec3 lp = vL + vS * 31.; float n1 = tri(lp * 1.7) * .6 + tri(lp * 5.3) * .4, n2 = cer > .01 ? tri(lp * 23.) * .6 + tri(lp * 61.) * .4 : .5, su = vM.z, ox = max(0., -vM.w);
    vec3 a_ = abs(vNo); float cho = vn(vec2((a_.x > a_.z ? lp.z : lp.x) * 13., lp.y * .7)); diffuseColor.rgb *= vColor.rgb * (.8 + .28 * vS + .22 * (n2 - .5));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.40, .37, .32) + vec3(.012, .010, .007), clamp(smoothstep(.42, .78, n1) * .7 + smoothstep(.55, .85, cho) * .5, 0., 1.) * su);
    float oxi = smoothstep(.62 - .32 * ox, .78 - .30 * ox, n1 * .62 + n2 * .22 + cho * .16) * step(.001, ox); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.19, .066, .022), vec3(.075, .028, .014), n2), oxi * .9);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .08, .065), smoothstep(.5, .0, gAlto) * su * .55 * (.4 + n1));`,
  rugosidad: `roughnessFactor = mix(mix(vM.x, .92, oxi), .95, su * smoothstep(.5, .8, n1) * .4); { float ar = smoothstep(.1, .8, inverseTransformDirection(normalize(vNormal), viewMatrix).y); float mo = uMojado * (.3 + .7 * ar) * (1. - .5 * oxi); roughnessFactor = mix(roughnessFactor, min(roughnessFactor, .16 + .5 * n2), mo * .8); diffuseColor.rgb *= mix(1., .76, mo * step(vM.y, .5)); }`,
  normal: `if (cer > .02) { float q_ = n1 * .9 + n2 * .35 + oxi * .3; vec2 dl = vec2(dFdx(q_), dFdy(q_)); vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float dt_ = dot(px, r1); vec3 gr = sign(dt_) * (dl.x * r1 + dl.y * r2); normal = normalize(abs(dt_) * normal + gr * .011 * (.25 + su) * cer); }`,
  emision: 'if (vM.w > 0.) totalEmissiveRadiance += vColor.rgb * (vM.w > 1. ? vM.w - 1. : vM.w * uNoche * 9.);',
  ao: 'cv *= mix(.62, 1., smoothstep(0., .45, gAlto));',
};
let matP; export const materialPieza = () => matP ||= (() => { const m = parchar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), { clave: 'pieza', ...HACER }), f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y * (1. - oxi);'); }; return m; })();

// Conjunto de piezas iguales repartidas por el barrio; se dibujan sólo las cercanas y a la vista
export class Racimo {
  constructor(escena, lods, mat, P, { sombra = true, orden = 0, alto = 2, preparar } = {}) {
    const n = this.n = P.length; this.L = lods.map(l => l[1]); this.alto = alto; this.X = new Float32Array(n * 3); this.A = new Float32Array(n * 16); const o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    P.forEach((p, i) => { this.X.set([p.x, p.y, p.z], i * 3); o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx || 0, p.a || 0, p.rz || 0); Array.isArray(p.s) ? o.scale.set(...p.s) : o.scale.setScalar(p.s || 1); o.updateMatrix(); this.A.set(o.matrix.elements, i * 16); });
    this.m = lods.map(([g, , m2], l) => { const cap = lods[l][3] || n, M = new THREE.InstancedMesh(preparar ? preparar(g.clone(), cap) : g, m2 || mat, Math.max(1, Math.min(n, cap))); M.frustumCulled = false; M.castShadow = sombra && l === 0; M.receiveShadow = true; M.renderOrder = orden; M.count = 0; M.visible = false; escena.add(M); return M; });
  }
  paso(c, d, cf, alPoner) {
    const X = this.X, A = this.A, n = this.m.map(() => 0), dl = Math.hypot(d.x, d.z) || 1, mx = this.L.at(-1);
    for (let i = 0; i < this.n; i++) { const x = X[i * 3] - c.x, z = X[i * 3 + 2] - c.z, rh = Math.hypot(x, z), r = Math.hypot(rh, Math.max(0, c.y - X[i * 3 + 1] - 8)) / LOD.f; if (r > mx || rh > 9 + this.alto && (x * d.x + z * d.z) / (rh * dl) < cf) continue; let l = 0; while (r > this.L[l]) l++; const M = this.m[l]; if (n[l] >= M.instanceMatrix.count) continue; M.instanceMatrix.array.set(A.subarray(i * 16, i * 16 + 16), n[l] * 16); alPoner?.(M, n[l], i); n[l]++; }
    this.m.forEach((M, l) => { M.count = n[l]; M.visible = n[l] > 0; if (n[l]) { M.instanceMatrix.clearUpdateRanges(); M.instanceMatrix.addUpdateRange(0, n[l] * 16); M.instanceMatrix.needsUpdate = true; } });
  }
}
export const LOD = { f: 1 }; // >1 muestra el detalle más lejos (cámara con más aumento, imagen grande)
// coseno del ángulo horizontal que alcanza a ver la cámara; mirando muy hacia abajo ve todo alrededor
export const mirada = (cam, d, ex = .3) => { cam.getWorldDirection(d); const v = cam.fov * Math.PI / 360, h = Math.atan(Math.tan(v) * cam.aspect), p = Math.abs(Math.asin(Math.max(-1, Math.min(1, d.y)))) + v; if (p > 1.5) return -2; return Math.cos(Math.min(3.1, Math.atan(Math.tan(h) * 1.08 / Math.cos(p)) + ex)); };
