// Carros reales del barrio: los parqueados salen de la fotografía aérea (posición, tamaño y color); los demás circulan por la malla vial.
import * as THREE from 'three';
import { mirada, LOD } from './piezas.js';
import { U, HI, parchar } from './luz.js';
import { caja, json, imagen, Capas } from './datos.js';
import { terreno, via, clase } from './suelo.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), B = 'g/ve/';
const az = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const PINT = { blanco: lin('#e9e9e6'), plata: lin('#a9adb0'), gris: lin('#6a6e72'), humo: lin('#3c4044'), negro: lin('#101113'), rojo: lin('#8d1016'), vino: lin('#4b0d16'), azul: lin('#17335f'), cielo: lin('#3f6f97'), verde: lin('#1f3a2c'), arena: lin('#a08d6c'), taxi: lin('#f4b400'), sitp: lin('#0d63b5'), naranja: lin('#d9650b') };

let rec;
export async function recursosCarros(renderer, lado = 1024) {
  if (rec) return rec; const [J, t] = await Promise.all([json(B + 've.json'), caja(B + 'g.png')]), T = new Capas(renderer, lado, J.length, { repetir: false });
  await Promise.all(J.map(async (_, i) => T.poner(i, await imagen(`${B}${i}.webp`)))); T.mips();
  // las llantas marcan el piso: se sube el modelo si sus ruedas quedaron por debajo
  for (const o of J) { const k = o.sube = o.cen?.length ? Math.max(0, ...o.cen.map(c => c[2] - c[0])) - .012 : 0; if (k > .01) { o.cen.forEach(c => { c[0] += k; }); o.pl?.forEach(p => { p[0] += k; }); o.dim[1] += k; } else o.sube = 0; }
  const M = J.map((o, q) => ({ ...o, geo: [0, 1, 2].map(l => {
    const g = new THREE.BufferGeometry(), p = t(`${q}p${l}`), n = t(`${q}n${l}`), u = t(`${q}u${l}`), c = t(`${q}c${l}`), m = t(`${q}m${l}`), a = t(`${q}o${l}`), w = l < 2 && o.cen?.length ? t(`${q}w${l}`) : null, x = t(`${q}i${l}`), N = p.n;
    const P = new Float32Array(N * 3), No = new Int8Array(N * 4), Uv = new Uint16Array(N * 2), C = new Uint8Array(N * 4), Me = new Uint8Array(N * 4), W = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[k][i] / 32000 * o.e; No[i * 4 + k] = n[k][i]; } No[i * 4 + 3] = a[0][i] >> 1; Uv[i * 2] = u[0][i]; Uv[i * 2 + 1] = u[1][i]; for (let k = 0; k < 4; k++) { C[i * 4 + k] = c[k][i]; Me[i * 4 + k] = m[k][i]; } if (l === 2) Me[i * 4 + 3] = 5; P[i * 3 + 1] += o.sube; if (w) { W[i * 2] = w[0][i] ? w[0][i] / 1000 + o.sube : 0; W[i * 2 + 1] = w[1][i] / 1000; } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const nb = new THREE.InterleavedBuffer(No, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true)); g.setAttribute('aO', new THREE.InterleavedBufferAttribute(nb, 1, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(Uv, 2, true)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(Me, 4)); g.setAttribute('aW', new THREE.BufferAttribute(W, 2)); g.setIndex(new THREE.BufferAttribute(x[0], 1)); g.computeBoundingSphere(); return g;
  }) }));
  return rec = { T, M, ix: Object.fromEntries(J.map((o, i) => [o.n, i])) };
}

const GOTAS = `// gotas redondas: devuelve la pendiente (xy) y cuánto hay de gota (z)
vec3 gotasEn(vec2 p, float corre){ vec3 o = vec3(0.); for (int k = 0; k < 2; k++) { float E = k == 0 ? 74. : 31.; vec2 g = p * E + float(k) * 7.3, i = floor(g), f = fract(g) - .5, r = h22(i); float R = (k == 0 ? .10 + .24 * r.x * r.x : step(.62, r.y) * (.16 + .22 * r.x)); vec2 d = f - (r - .5) * .36; d.x *= 1. + .25 * r.y; float l = length(d); if (R > .01 && l < R) { float t = l / R; o = vec3(d / R * t * 1.15, smoothstep(1., .82, t)); } }
  vec2 q = vec2(p.x * 21., p.y * 1.7 + corre * (.4 + h11(floor(p.x * 21.)))); vec2 j = floor(q), k2 = fract(q) - .5; float s = h21(j); if (s > .80) { float an = .10 + .05 * sin(q.y * 9.), l = abs(k2.x + .18 * sin(q.y * 4. + s * 20.)); if (l < an) o = vec3(k2.x / an * .5, 0., .6 * smoothstep(.5, .3, abs(k2.y))); } return o; }`;
const material = T => parchar(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), {
  clave: 'carro', uni: { uVe: { value: T } },
  vCab: 'attribute vec4 aC, aM, iA, iP; attribute float aO; attribute vec2 aW; varying vec2 vU; varying vec4 vC, vI, vP; flat varying vec4 vM; varying vec4 vO;',
  vPos: 'if (aW.x > 0.) { float c = cos(iA.y), s = sin(iA.y); vec2 q = transformed.yz - aW; transformed.yz = aW + vec2(q.x * c - q.y * s, q.x * s + q.y * c); }',
  vMundo: 'vU = uv; vC = aC; vM = aM; vI = iA; vP = iP; vO = vec4(position, aO);',
  fCab: `uniform sampler2DArray uVe; varying vec2 vU; varying vec4 vC, vI, vP; flat varying vec4 vM; varying vec4 vO; float gVid, gPin, gBar, gGo; vec3 gLuz; ${GOTAS}`,
  color: `{ int bits = int(vM.w + .5); vec3 c = vC.rgb * vC.rgb * 1.6; gPin = vC.a; gVid = (bits & 2) == 2 ? 1. : 0.; gLuz = vec3(0.);
    if ((bits & 1) == 1) { vec4 t = texture(uVe, vec3(vU, floor(vI.x + .5))); c *= t.rgb; gPin *= clamp((1. - t.a) / .6, 0., 1.); }
    if ((bits & 4) == 4 && gPin < .3 && dot(c, vec3(.33)) < .02 && vO.y > .7) gVid = 1.;
    vec3 pin = vP.rgb * min(c * 2., vec3(1.35)); c = mix(c, pin, gPin); if (gVid > .5) c = vec3(.006, .0075, .008);
    int on = int(vI.w + .5); if (vM.z > .5 && vM.z < 1.5 && (on & 1) == 1) gLuz = vec3(1., .9, .72) * (.25 + 2.2 * dot(c, vec3(.33))) * 5.; if (vM.z > 1.5) gLuz = vec3(1., .035, .02) * c.r * ((on & 2) == 2 ? 6. : (on & 1) == 1 ? 1.3 : 0.);
    // barro y mugre de aguacero: sube desde las llantas
    float n = fbm(vO.zy * 2.7 + vI.z * 31.) ; gBar = vP.a * clamp(smoothstep(.95, .12, vO.y + (n - .5) * .7) * (.35 + .9 * n) + .10 * n, 0., 1.) * (1. - gVid * .75); c = mix(c, vec3(.105, .088, .066) * (.7 + .5 * n), gBar * .72); diffuseColor.rgb = c * (.45 + .55 * vO.w); }`,
  rugosidad: `gGo = 0.; float cerca = smoothstep(7.5, 2.6, length(vW - cameraPosition)); roughnessFactor = gVid > .5 ? .06 : mix(vM.x / 255., .24, gPin); roughnessFactor = mix(roughnessFactor, .8, gBar * .8); roughnessFactor = mix(roughnessFactor, min(roughnessFactor, .2), uMojado * .6);`,
  normal: `if (cerca > .01 && uMojado > .05 && (gVid > .5 || gPin > .4)) { vec3 a = abs(inverseTransformDirection(normal, viewMatrix)); vec2 q = a.y > .68 ? vO.xz : vec2(vO.x + vO.z, vO.y); vec3 g = gotasEn(q, a.y > .68 ? 0. : uT * .22 * uLluvia); gGo = g.z * cerca; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(q), s1 = dFdy(q); float dt_ = sign(s0.x * s1.y - s1.x * s0.y); vec3 S_ = normalize((q0 * s1.y - q1 * s0.y) * dt_ + 1e-9), T_ = normalize((q1 * s0.x - q0 * s1.x) * dt_ + 1e-9); normal = normalize(normal + (S_ * g.x + T_ * g.y) * .75 * gGo); roughnessFactor = mix(roughnessFactor, .05, gGo * .7); }`,
  emision: 'totalEmissiveRadiance += gLuz;',
  ao: 'cv *= .22 + .78 * vO.w; if (gVid > .5 || gPin > .4) reflectedLight.indirectSpecular *= 1.25;',
});

const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const LETRAS = 'ABCDEFGHJKLMNPRSTUVWXYZ', placasTex = () => lienzo(1024, 1024, g => { for (let i = 0; i < 64; i++) { const x = i % 8 * 128, y = (i >> 3) * 128, pub = i >= 48, L = [0, 1, 2].map(k => LETRAS[az(i, k) * LETRAS.length | 0]).join(''), n = String(100 + (az(i, 9) * 899 | 0)); g.fillStyle = pub ? '#e8e8e4' : '#e9b90c'; g.fillRect(x, y, 128, 128); g.strokeStyle = '#17150f'; g.lineWidth = 5; g.strokeRect(x + 5, y + 6, 118, 116); g.fillStyle = '#12110d'; g.textAlign = 'center'; g.save(); g.translate(x + 64, y + 82); g.scale(1, 1.75); g.font = '700 33px "Arial Narrow", Arial, sans-serif'; g.fillText(`${L} ${n}`, 0, 0, 110); g.restore(); g.font = '700 15px Arial, sans-serif'; g.fillText('BOGOTA D.C.', x + 64, y + 112, 100); g.fillStyle = 'rgba(60,45,25,.28)'; for (let k = 0; k < 26; k++) g.fillRect(x + az(i, k + 20) * 126, y + 60 + az(i, k + 50) * 66, 2 + az(k) * 5, 2 + az(k, 3) * 4); } });

export class Carros {
  constructor(escena, tabla, r, cal, meta) {
    this.r = r; this.cal = cal; this.D = cal > 1 ? [15, 58, 420] : cal > 0 ? [9, 36, 300] : [5, 20, 190]; const cap = cal > 1 ? [16, 90, 460] : cal > 0 ? [8, 50, 300] : [5, 24, 170], mat = material(r.T.tex);
    this.m = r.M.map((o, j) => o.geo.map((g0, l) => { const g = g0.clone(), n = cap[l] >> (j > 11 ? 1 : 0); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); const M = new THREE.InstancedMesh(g, mat, n); M.frustumCulled = false; M.castShadow = l < 2 && cal > 0; M.receiveShadow = true; M.count = 0; escena.add(M); return M; }));
    // sombra de contacto
    const gs = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.so = new THREE.InstancedMesh(gs, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: lienzo(64, 128, g => { const d = g.createImageData(64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const u = Math.max(0, Math.abs(x - 31.5) / 32 - .58) / .42, v = Math.max(0, Math.abs(y - 63.5) / 64 - .74) / .26, a = Math.max(0, 1 - Math.hypot(u, v)); d.data[(y * 64 + x) * 4 + 3] = 205 * a * a * (3 - 2 * a); } g.putImageData(d, 0, 0); }) }), 620); this.so.frustumCulled = false; this.so.renderOrder = 2; this.so.count = 0; escena.add(this.so);
    // placas y letrero de taxi
    const gp = new THREE.PlaneGeometry(.335, .165); gp.setAttribute('iU', new THREE.InstancedBufferAttribute(new Float32Array(160), 1)); this.pl = new THREE.InstancedMesh(gp, parchar(new THREE.MeshStandardMaterial({ map: placasTex(), roughness: .45 }), { clave: 'placa', vCab: 'attribute float iU;', vMundo: 'vMapUv = (vec2(mod(iU, 8.), 7. - floor(iU / 8.)) + uv) / 8.;' }), 160); this.pl.frustumCulled = false; this.pl.count = 0; escena.add(this.pl);
    const gt = new THREE.BoxGeometry(.46, .15, .13); this.tx = new THREE.InstancedMesh(gt, new THREE.MeshStandardMaterial({ map: lienzo(256, 96, g => { g.fillStyle = '#f7c21a'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#14120c'; g.font = '700 74px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('TAXI', 128, 74); }), emissive: '#ffb52e', emissiveIntensity: .35, roughness: .4 }), 60); this.tx.material.emissiveMap = this.tx.material.map; this.tx.frustumCulled = false; this.tx.count = 0; escena.add(this.tx);
    // destellos de las luces encendidas
    const gl = new THREE.InstancedBufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); gl.setIndex([0, 1, 2, 2, 1, 3]); this.lA = new THREE.InstancedBufferAttribute(new Float32Array(400 * 4), 4); this.lB = new THREE.InstancedBufferAttribute(new Float32Array(400 * 4), 4); gl.setAttribute('eA', this.lA); gl.setAttribute('eB', this.lB); gl.instanceCount = 0; this.gl = gl;
    const ml = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 eA, eB; varying vec2 u; varying vec3 c; void main(){ u = position.xy; c = eB.rgb; vec4 p = viewMatrix * vec4(eA.xyz, 1.); float d = -p.z; p.xy += position.xy * eA.w * (1. + d * .012); p.z += .25; c *= eB.a * exp(-d * .004); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 u; varying vec3 c; void main(){ float r = length(u); float a = pow(max(0., 1. - r), 3.) + .25 * pow(max(0., 1. - r), 1.3) * .3; gl_FragColor = vec4(c * a, 1.); }' }); const ol = new THREE.Mesh(gl, ml); ol.frustumCulled = false; ol.renderOrder = 8; escena.add(ol);
    this.malla = new Map(); this.P = []; this.V = []; this.parquear(tabla); this.trazar(tabla, meta); this.u = [1e9, 0, 0]; this.o = new THREE.Object3D(); this.ns = 0;
  }
  nuevo(x, z, ang, n, pintura, sem) { const M = this.r.M[this.r.ix[n]], e = { x, z, ang, j: this.r.ix[n], p: pintura, s: sem, L: M.dim[2], A: Math.min(M.dim[0], 2.5), h: M.dim[1], giro: 0, luz: 0, barro: .35 + .65 * az(sem, 5), taxi: pintura === PINT.taxi, pub: pintura === PINT.taxi || n === 'bus', m: new THREE.Matrix4() }; this.asentar(e); return e; }
  asentar(e) { // sigue la pendiente del piso
    const s = Math.sin(e.ang), c = Math.cos(e.ang), a = e.L * .36, b = e.A * .36, y = (u, v) => { const px = e.x + s * u + c * v, pz = e.z + c * u - s * v, d = via(px, pz); return terreno(px, pz) - .14 * Math.min(1, Math.max(0, d * 5 + .5)); }, f = y(a, 0), t = y(-a, 0), i = y(0, b), d = y(0, -b); e.y = (f + t + i + d) / 4;
    const F = Carros.F ||= new V3(), R = Carros.R ||= new V3(), N = Carros.N ||= new V3(); F.set(s * a * 2, f - t, c * a * 2).normalize(); R.set(c * b * 2, i - d, -s * b * 2).normalize(); N.crossVectors(F, R).normalize(); R.crossVectors(N, F); e.m.makeBasis(R, N, F).setPosition(e.x, e.y, e.z); return e;
  }
  pintar(r, g, b, s) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, a = az(s, 77); if (d < 34) return mx > 176 ? PINT.blanco : mx > 128 ? a < .5 ? PINT.plata : PINT.blanco : mx > 82 ? a < .55 ? PINT.gris : PINT.plata : a < .55 ? PINT.negro : PINT.humo; const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; if (h > .55 && h < 1.35 && mx > 120) return d > 70 ? PINT.taxi : PINT.arena; if (h < .55 || h > 5.4) return a < .3 ? (mx > 105 ? PINT.rojo : PINT.vino) : a < .52 ? PINT.blanco : a < .74 ? PINT.gris : a < .88 ? PINT.plata : PINT.negro; if (h < 2.8) return PINT.verde; return mx > 125 ? PINT.cielo : PINT.azul; }
  parquear(t) {
    const a = t('caa'), b = t('cab'); let n = 0;
    for (let i = 0; i < a.n; i++) {
      const x = a[0][i] / 32, z = a[1][i] / 32, an = a[2][i] / 5000, L = a[3][i] / 100, W = a[4][i] / 100, ty = b[3][i], pin = this.pintar(b[0][i], b[1][i], b[2][i], i), q = L > 6.3 && ty === 0 ? Math.max(1, Math.round(L / 4.9)) : 1;
      for (let k = 0; k < q; k++) {
        const u = q > 1 ? (k - (q - 1) / 2) * L / q : 0, s = i + k * .37, r = az(s, 3), l = q > 1 ? 3.6 + r * 1.1 : L; let m;
        if (pin === PINT.taxi) m = r < .5 ? 'compact' : r < .8 ? 'logan' : 'hatch'; else if (ty === 2) m = 'bus'; else if (ty === 1) m = L > 7.5 ? (r < .1 ? 'basura' : L > 9.5 ? 'bus' : 'furgon') : r < .75 ? 'furgon' : 'pickup'; else if (l < 3.75) m = r < .72 ? 'compact' : r < .84 ? 'carry' : 'hatch'; else if (l < 4.25) m = r < .3 ? 'hatch' : r < .55 ? 'logan' : r < .78 ? 'aveo' : r < .9 ? 'compact' : 'jeep'; else if (l < 4.7) m = r < .24 ? 'mazda' : r < .46 ? 'aveo' : r < .64 ? 'logan' : r < .78 ? 'sedan' : r < .88 ? 'wagon' : 'suv'; else m = r < .5 ? 'suv' : r < .68 ? 'pickup' : r < .84 ? 'minivan' : 'jeep';
        const px = x + Math.cos(an) * u, pz = z + Math.sin(an) * u, e = this.nuevo(px, pz, Math.PI / 2 - an + (az(s, 8) > .5 ? Math.PI : 0) + (az(s, 9) - .5) * .05, m, m === 'bus' ? PINT.sitp : pin, s); const kx = Math.floor(px / 8), kz = Math.floor(pz / 8), key = kx * 4096 + kz; let g = this.malla.get(key); if (!g) this.malla.set(key, g = []);
        // no encima de otro ya puesto
        let choca = false; for (let i2 = -1; i2 < 2 && !choca; i2++) for (let j2 = -1; j2 < 2; j2++) { const h = this.malla.get((kx + i2) * 4096 + kz + j2); if (h?.some(o => Math.hypot(o.x - px, o.z - pz) < 1.7)) { choca = true; break; } } if (choca) continue; g.push(e); this.P.push(e); n++;
      }
    }
  }
  // carros puestos a mano: [x, z, rumbo, modelo, pintura]
  estacionar(L) { for (const h of this.malla.values()) for (let j = h.length - 1; j >= 0; j--) { const q = h[j]; if (q.x > -313 && q.x < -198.8 && q.z > -312 && q.z < -291.5 + .1 * (q.x + 265) + (q.x > -265 ? 2 : 0)) { this.P.splice(this.P.indexOf(q), 1); h.splice(j, 1); } } L.forEach(([x, z, an, n, pin], i) => { const kx = Math.floor(x / 8), kz = Math.floor(z / 8); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = (kx + a) * 4096 + kz + b, h = this.malla.get(k); if (h) for (let j = h.length - 1; j >= 0; j--) if (!h[j].fijo && Math.hypot(h[j].x - x, h[j].z - z) < 4) { this.P.splice(this.P.indexOf(h[j]), 1); h.splice(j, 1); } } const e = this.nuevo(x, z, an, n, PINT[pin], 900 + i * 1.7); e.fijo = 1; const k = kx * 4096 + kz; let g = this.malla.get(k); if (!g) this.malla.set(k, g = []); g.push(e); this.P.push(e); }); }
  // ——— tránsito ———
  trazar(t, meta) {
    const v = t('viv'), n = t('vin'); let o = 0; const S = this.S = [], N = this.N = new Map(), nodo = (x, z) => { const k = Math.round(x) + ',' + Math.round(z); let q = N.get(k); if (!q) N.set(k, q = { x, z, sal: [], cl: 9 }); return q; };
    for (let i = 0; i < n.n; i++) { const c = n[0][i], P = []; for (let k = 0; k < c; k++) P.push([v[0][o + k] / 32, v[1][o + k] / 32]); o += c; let L = 0; for (let k = 1; k < c; k++) L += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); if (L < 6 || n[1][i] > 4) continue; S.push({ P, L, cl: n[1][i], v: n[2][i], w: n[3][i] / 10 || 6.4, a: Math.atan2(P[c - 1][0] - P[0][0], P[c - 1][1] - P[0][1]) }); }
    // sentido: por la derecha; en vías de dos calzadas la otra queda a la izquierda
    for (const s of S) { s.uno = 0; const mx = (s.P[0][0] + s.P.at(-1)[0]) / 2, mz = (s.P[0][1] + s.P.at(-1)[1]) / 2, dx = Math.sin(s.a), dz = Math.cos(s.a); let bd = 45, lado = 0; if (s.cl === 1) for (const q of S) { if (q === s || q.v !== s.v || q.cl !== 1 || Math.abs(Math.sin(q.a - s.a)) > .3) continue; let d = 1e9, ld = 0; for (let k = 1; k < q.P.length; k++) { const ax = q.P[k - 1][0], az_ = q.P[k - 1][1], bx = q.P[k][0] - ax, bz = q.P[k][1] - az_, l2 = bx * bx + bz * bz, u = Math.max(0, Math.min(1, ((mx - ax) * bx + (mz - az_) * bz) / l2)), px = ax + bx * u - mx, pz = az_ + bz * u - mz, e = Math.hypot(px, pz); if (e < d) { d = e; ld = px * dz - pz * dx; } } if (d > 4 && d < bd) { bd = d; lado = ld; } } s.uno = lado > 0 ? 1 : lado < 0 ? -1 : s.cl > 1 && s.w < 6 ? az(s.v, 3) > .5 ? 1 : -1 : 0; }
    // con +x al este y +z al sur, la izquierda de quien va hacia (dx,dz) es (dz,-dx)
    for (const s of S) { const a = nodo(...s.P[0]), b = nodo(...s.P.at(-1)); if (s.uno >= 0) a.sal.push({ s, d: 1, a, b }); if (s.uno <= 0) b.sal.push({ s, d: -1, a: b, b: a }); a.cl = Math.min(a.cl, s.cl); b.cl = Math.min(b.cl, s.cl); a.n = (a.n || 0) + 1; b.n = (b.n || 0) + 1; }
    this.A = [...N.values()].flatMap(q => q.sal); this.nv = this.cal > 1 ? 54 : this.cal > 0 ? 32 : 18;
  }
  carril(r, k) { // puntos del carril: desplazado a la derecha del eje
    const s = r.s, P = r.d > 0 ? s.P : [...s.P].reverse(), dos = s.uno === 0, nc = dos ? 1 : Math.max(1, Math.floor(s.w / 3)), of = dos ? Math.max(1.5, s.w * .25) : (k % nc - (nc - 1) / 2) * 3.05, o = []; let ac = 0; const rec = Math.min(7.5, s.L * .28);
    for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; let x = P[i][0] - dz * of, z = P[i][1] + dx * of; if (i === 0) { x += dx * rec; z += dz * rec; } if (i === P.length - 1) { x -= dx * rec; z -= dz * rec; } o.push([x, z, dx, dz]); } return o;
  }
  ruta(e, r) { // agrega a la ruta el tramo r, con una curva que lo une al anterior
    const C = this.carril(r, e.k), u = e.R.at(-1); if (u) { const a = u, b = C[0], cr = a[2] * b[3] - a[3] * b[2]; let cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2; if (Math.abs(cr) > .15) { const w = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / cr; if (w > 0 && w < 40) { cx = a[0] + a[2] * w; cz = a[1] + a[3] * w; } } for (let i = 1; i < 8; i++) { const t = i / 8, q = 1 - t, x = q * q * a[0] + 2 * q * t * cx + t * t * b[0], z = q * q * a[1] + 2 * q * t * cz + t * t * b[1]; e.R.push([x, z, 0, 0]); } e.alto = null; }
    C.forEach(p => e.R.push(p)); e.tr = r;
  }
  siguiente(r) { const L = r.b.sal.filter(q => q.s !== r.s); if (!L.length) return null; const a = r.s.a + (r.d < 0 ? Math.PI : 0); let t = 0; const w = L.map(q => { const b = q.s.a + (q.d < 0 ? Math.PI : 0), c = Math.cos(b - a), k = (c > .7 ? 6 : c > -.4 ? 1 : .02) * (q.s.cl < 3 ? 2 : .7); t += k; return k; }); let x = Math.random() * t; for (let i = 0; i < L.length; i++) if ((x -= w[i]) <= 0) return L[i]; return L[0]; }
  fase(n, dx, dz) { const t = (U.uT.value + (n.x * 7 + n.z * 3) % 40 + 80) % 44, ns = Math.abs(dz) > Math.abs(dx); return ns ? t < 20 ? 0 : t < 23 ? 1 : 2 : t > 25 && t < 39 ? 0 : t >= 39 && t < 42 ? 1 : 2; } // 0 verde, 1 amarillo, 2 rojo
  semaforo(n, dx, dz) { if (n.cl > 2 || n.n < 3) return true; const t = (U.uT.value + (n.x * 7 + n.z * 3) % 40 + 80) % 44, ns = Math.abs(dz) > Math.abs(dx); return ns ? t < 23 : t > 25 && t < 42; }
  sembrar(c, lejos) {
    for (let k = 0; k < 30; k++) {
      const r = this.A[Math.random() * this.A.length | 0]; if (Math.random() > [0, 1, .7, .3, .12][r.s.cl]) continue; const p = r.s.P[0], d = Math.hypot(p[0] - c.x, p[1] - c.z); if (d > 330 || lejos && d < 110 || Math.abs(p[0]) > HI - 20 || Math.abs(p[1]) > HI - 20) continue;
      const q = Math.random(), n = q < .15 && r.s.cl === 1 ? 'bus' : q < .17 ? 'furgon' : q < .19 ? 'carry' : q < .37 ? 'compact' : q < .5 ? 'logan' : q < .6 ? 'aveo' : q < .7 ? 'mazda' : q < .78 ? 'hatch' : q < .88 ? 'suv' : q < .93 ? 'sedan' : q < .96 ? 'pickup' : 'minivan', tx = ['compact', 'logan', 'hatch'].includes(n) && Math.random() < .55, w = Math.random(), col = n === 'bus' ? PINT.sitp : n === 'furgon' || n === 'carry' ? PINT.blanco : tx ? PINT.taxi : w < .26 ? PINT.blanco : w < .46 ? PINT.plata : w < .66 ? PINT.gris : w < .84 ? PINT.negro : w < .92 ? PINT.rojo : PINT.azul;
      const e = this.nuevo(p[0], p[1], 0, n, col, Math.random() * 1e3); e.k = Math.random() * 6 | 0; e.R = []; this.ruta(e, r); e.i = 1; e.f = Math.random(); e.v = 6; e.vm = (r.s.cl === 1 ? 11 : 8) * (.8 + .4 * Math.random()); e.luz = 1; e.ang = Math.atan2(e.R[1][0] - e.R[0][0], e.R[1][1] - e.R[0][1]); e.x = e.R[0][0] + (e.R[1][0] - e.R[0][0]) * e.f; e.z = e.R[0][1] + (e.R[1][1] - e.R[0][1]) * e.f; if (this.V.some(o => Math.hypot(o.x - e.x, o.z - e.z) < 11)) continue; this.asentar(e); return e;
    } return null;
  }
  mover(dt, c, jug) {
    if (this.quieto) { this.V.length = 0; this.sem = false; return; }
    const V = this.V; while (V.length < this.nv) { const e = this.sembrar(c, this.sem); if (!e) break; V.push(e); } this.sem = true;
    for (let i = V.length - 1; i >= 0; i--) {
      const e = V[i], fx = Math.sin(e.ang), fz = Math.cos(e.ang); let vm = e.vm; e.pito = Math.max(0, (e.pito || 0) - dt);
      // curva, carro de adelante, semáforo y peatón
      for (const o of V) { if (o === e) continue; const dx = o.x - e.x, dz = o.z - e.z, a = dx * fx + dz * fz; if (a < 0 || a > 26) continue; const l = Math.abs(dx * fz - dz * fx); if (l < 1.9 && Math.cos(o.ang - e.ang) > -.3 || l < 1.3) { const g = a - (o.L + e.L) / 2 - 1.6; vm = Math.min(vm, Math.max(0, g * .8)); } }
      if (jug) { const dx = jug.x - e.x, dz = jug.z - e.z, a = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx); if (a > 0 && a < 17 && l < 1.75) { vm = Math.min(vm, Math.max(0, (a - e.L / 2 - 1.8) * .75)); if (a < 9 && !e.pito) { e.pito = 5 + Math.random() * 5; this.alPitar?.(e); } } }
      const n = e.tr.b, dn = Math.hypot(n.x - e.x, n.z - e.z), an = (n.x - e.x) * fx + (n.z - e.z) * fz; if (an > 9 && dn < 32 && !this.semaforo(n, fx, fz)) vm = Math.min(vm, Math.max(0, (dn - 12.5) * .7));
      const frena = vm < e.v - .4; e.v += Math.max(-7 * dt, Math.min(2.2 * dt, vm - e.v)); if (e.v < .05) e.v = 0; e.luz = 1 | (frena || e.v < .3 ? 2 : 0);
      let av = e.v * dt; e.giro += av / .31;
      while (av > 0) { const a = e.R[e.i - 1], b = e.R[e.i]; if (!b) break; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || .001, q = (1 - e.f) * l; if (av < q) { e.f += av / l; av = 0; } else { av -= q; e.f = 0; e.i++; if (e.i >= e.R.length - 1) { const s = this.siguiente(e.tr); if (!s) { e.fin = 1; break; } this.ruta(e, s); } if (e.i > 40) { e.R.splice(0, 30); e.i -= 30; } } }
      const a = e.R[e.i - 1], b = e.R[e.i] || a, d = Math.hypot(e.x - c.x, e.z - c.z); if (e.fin || d > 380 || Math.abs(e.x) > HI - 4 || Math.abs(e.z) > HI - 4) { V.splice(i, 1); continue; }
      e.x = a[0] + (b[0] - a[0]) * e.f; e.z = a[1] + (b[1] - a[1]) * e.f; if (b !== a) { const t = Math.atan2(b[0] - a[0], b[1] - a[1]), dd = Math.atan2(Math.sin(t - e.ang), Math.cos(t - e.ang)); e.ang += dd * Math.min(1, dt * (1.2 + e.v * .55)); } if (d < 200) this.asentar(e); else { e.y = terreno(e.x, e.z) - .14; e.m.makeRotationY(e.ang).setPosition(e.x, e.y, e.z); }
    }
  }
  // cajas orientadas cercanas para choques: f(x, z, ang, medio largo, medio ancho, alto, carro)
  cajas(x, z, f) { const a = Math.floor(x / 8), b = Math.floor(z / 8); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = this.malla.get((a + i) * 4096 + b + j); if (l) for (const e of l) f(e.x, e.z, e.ang, e.L / 2, e.A / 2 - .06, e.h, e); } for (const e of this.V) if (Math.abs(e.x - x) < 9 && Math.abs(e.z - z) < 9) f(e.x, e.z, e.ang, e.L / 2, e.A / 2 - .06, e.h, e); }
  poner(e, r, n) {
    const q = r / Math.max(.8, e.L / 4.5); let l = q < this.D[0] ? 0 : q < this.D[1] ? 1 : 2; for (; l < 3; l++) if (n[e.j][l] < this.m[e.j][l].instanceMatrix.count) break; if (l > 2) return; const M = this.m[e.j][l], i = n[e.j][l]++; M.setMatrixAt(i, e.m); M.geometry.attributes.iA.setXYZW(i, e.j, e.giro, e.s % 97 / 97, e.luz); M.geometry.attributes.iP.setXYZW(i, e.p[0], e.p[1], e.p[2], e.barro);
    if (r < 95 && n.s < 620) { const o = this.o; o.matrix.copy(e.m); o.matrix.scale(this._s ||= new V3()); const k = this._k ||= new THREE.Matrix4(); k.makeScale(e.A * 1.12, 1, e.L * 1.07).setPosition(0, .02, 0); k.premultiply(e.m); this.so.setMatrixAt(n.s++, k); }
    const D = this.r.M[e.j]; if (r < 42 && D.pl && n.p < 158) { const k = this._k ||= new THREE.Matrix4(), id = e.pub ? 48 + (e.s * 7 | 0) % 16 : (e.s * 7 | 0) % 48; D.pl.forEach(([y, z], w) => { k.makeRotationY(w ? Math.PI : 0).setPosition(0, y, z + (w ? -.012 : .012)); k.premultiply(e.m); this.pl.geometry.attributes.iU.setX(n.p, id); this.pl.setMatrixAt(n.p++, k); }); }
    if (e.taxi && r < 130 && n.t < 60) { const k = this._k ||= new THREE.Matrix4(); k.makeTranslation(0, e.h + .055, -.1); k.premultiply(e.m); this.tx.setMatrixAt(n.t++, k); }
  }
  paso(cam, dt, forzar, jug) {
    const c = cam.position, d = this._d ||= new V3(); if (dt > 0) this.mover(Math.min(dt, .1), c, jug); const cf = mirada(cam, d), an = Math.atan2(d.x, d.z), da = Math.abs(((an - this.u[2] + 9.4248) % 6.2832) - 3.1416), dl = Math.hypot(d.x, d.z) || 1;
    if (forzar || Math.hypot(c.x - this.u[0], c.z - this.u[1]) > 2 || da > .1 || !this.n0) { this.u = [c.x, c.z, an]; const n = this.m.map(() => [0, 0, 0]); n.s = n.p = n.t = 0; const L = []; for (const e of this.P) { const x = e.x - c.x, z = e.z - c.z, rh = Math.hypot(x, z), r = Math.hypot(rh, Math.max(0, c.y - e.y - 8)) / LOD.f; if (r > this.D[2] || rh > 14 && (x * d.x + z * d.z) / (rh * dl) < cf) continue; L.push([r, e]); } L.sort((a, b) => a[0] - b[0]); for (const [r, e] of L) this.poner(e, r, n); this.n0 = n; this.todo = true; }
    const n = this.n0.map(q => [...q]); n.s = this.n0.s; n.p = this.n0.p; n.t = this.n0.t; let g = 0; const A = this.lA.array, Bb = this.lB.array;
    for (const e of this.V) { const x = e.x - c.x, z = e.z - c.z, r = Math.hypot(x, z); if (r > 14 && (x * d.x + z * d.z) / (r * dl) < cf) continue; this.poner(e, Math.hypot(r, Math.max(0, c.y - e.y - 8)) / LOD.f, n);
      const fx = Math.sin(e.ang), fz = Math.cos(e.ang), al = -(x * fx + z * fz) / (r || 1), D = this.r.M[e.j].dim; for (const s of [-1, 1]) { if (g > 396) break; const de = al > 0, zz = (de ? 1 : -1) * D[2] * .485, xx = s * D[0] * .34, yy = e.y + (D[1] > 2 ? .85 : .66), k = g * 4; A[k] = e.x + fx * zz + fz * xx; A[k + 1] = yy; A[k + 2] = e.z + fz * zz - fx * xx; A[k + 3] = de ? .42 : .26; const I = de ? 1.5 * Math.max(0, al) ** 1.5 : (e.luz & 2 ? 1.3 : .5) * Math.max(0, -al); Bb[k] = 1; Bb[k + 1] = de ? .86 : .05; Bb[k + 2] = de ? .62 : .03; Bb[k + 3] = I * (.55 + .9 * U.uNoche.value); g++; } }
    this.gl.instanceCount = g; this.lA.needsUpdate = this.lB.needsUpdate = true;
    const todo = this.todo || this.V.length; this.m.forEach((q, j) => q.forEach((M, l) => { const k = n[j][l], antes = M.count; M.count = k; if (!k || !todo) return; const i0 = this.todo ? 0 : this.n0[j][l]; if (i0 >= k && antes === k) return; for (const [at, w] of [[M.instanceMatrix, 16], [M.geometry.attributes.iA, 4], [M.geometry.attributes.iP, 4]]) { at.clearUpdateRanges(); at.addUpdateRange(i0 * w, (k - i0) * w); at.needsUpdate = true; } }));
    this.so.count = n.s; this.pl.count = n.p; this.tx.count = n.t; this.so.instanceMatrix.needsUpdate = this.pl.instanceMatrix.needsUpdate = this.tx.instanceMatrix.needsUpdate = this.pl.geometry.attributes.iU.needsUpdate = true; this.todo = false;
  }
}
