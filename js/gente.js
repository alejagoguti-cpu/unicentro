// Personas y animales escaneados (Microsoft Rocketbox, licencia MIT) con movimiento capturado, y lo que llevan en la mano.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as D from './datos.js';
import { parchar } from './luz.js';
import { Pieza, materialPieza } from './piezas.js';

const V3 = THREE.Vector3, modelos = {}, clips = {}, carga = new GLTFLoader();
export const SOLO = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const SUMA = { ...SOLO, blendDst: THREE.OneFactor };

// piel, tela y pelo mojados
const persona = (m, piel) => parchar(m, {
  clave: 'persona' + (piel ? 'p' : '') + (m.map ? 'm' : '') + (m.normalMap ? 'n' : '') + (m.alphaTest ? 'a' : ''),
  rugosidad: `{ float ar = smoothstep(-.1, .8, inverseTransformDirection(normalize(vNormal), viewMatrix).y), mo = uMojado * uLluvia * (.35 + .65 * ar), g_ = vn(vW.xy * 31. + vW.zz * 17.); ${piel ? 'roughnessFactor = mix(.56, .30, mo * (.4 + .6 * g_));' : 'roughnessFactor = mix(.9, .48 + .3 * g_, mo * .8); diffuseColor.rgb *= mix(1., .70, mo);'} }`,
  // la luz se cuela un poco en la piel y raspa el borde de la tela
  emision: `{ float bo_ = pow(1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 3.); totalEmissiveRadiance += diffuseColor.rgb * ${piel ? 'vec3(.16, .07, .05)' : 'vec3(.05)'} * bo_ * (1. - .6 * uNoche); }`,
  ao: 'cv *= mix(.6, 1., smoothstep(0., .5, gAlto));',
});

async function modelo(n) {
  const t = await D.caja(`g/pe/${n}.png`), b = t('glb')[0], dv = new DataView(b.buffer, b.byteOffset, b.byteLength), jl = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + jl))), bin = b.subarray(28 + jl);
  const L = D.MEM.chico ? 512 : 1024, im = await Promise.all((j.images || []).map(async i => { const v = j.bufferViews[i.bufferView], o = v.byteOffset || 0; const q = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, a = await createImageBitmap(new Blob([bin.subarray(o, o + v.byteLength)], { type: i.mimeType }), q); if (a.width <= L) return a; try { const b = await createImageBitmap(a, { ...q, resizeWidth: L, resizeHeight: Math.round(L * a.height / a.width), resizeQuality: 'high' }); a.close(); return b; } catch { return a; } })), ya = new Map();
  const fuente = r => r && im[j.textures[r.index].source ?? j.textures[r.index].extensions?.EXT_texture_webp?.source], tx = (i, srgb) => { if (!i) return null; if (ya.has(i)) return ya.get(i); const q = i.width < 8 ? null : D.textura(i, { srgb, repetir: true, aniso: 4 }); if (q) q.flipY = false; ya.set(i, q); return q; };
  const mats = j.materials.map(m => { const p = m.pbrMetallicRoughness || {}, op = /opacity/.test(m.name), piel = /head/.test(m.name), map = tx(fuente(p.baseColorTexture), true), normalMap = tx(fuente(m.normalTexture), false); const o = new THREE.MeshStandardMaterial({ map, normalMap, roughness: .85, metalness: 0, side: op ? THREE.DoubleSide : THREE.FrontSide, alphaTest: op ? .42 : 0 }); if (p.baseColorFactor) o.color.setRGB(...p.baseColorFactor); if (normalMap) o.normalScale.set(1.1, 1.1); o.name = m.name; o.userData.piel = piel; return persona(o, piel); });
  for (const m of j.materials) { m.name = m.name || 'm'; delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; } delete m.extensions; }
  delete j.textures; delete j.images; delete j.samplers; let s = JSON.stringify(j); while (s.length % 4) s += ' '; const jb = new TextEncoder().encode(s); let pad = jb.length; while (pad % 4) pad++;
  const g = new Uint8Array(28 + pad + bin.length), w = new DataView(g.buffer); g.fill(32, 20, 20 + pad); w.setUint32(0, 0x46546C67, true); w.setUint32(4, 2, true); w.setUint32(8, g.length, true); w.setUint32(12, pad, true); w.setUint32(16, 0x4E4F534A, true); g.set(jb, 20); w.setUint32(20 + pad, bin.length, true); w.setUint32(24 + pad, 0x004E4942, true); g.set(bin, 28 + pad);
  const e = await new Promise((si, no) => carga.parse(g.buffer, '', si, no)); e.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const f = m => mats.find(q => q.name === m.name) || mats[0]; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); } });
  return modelos[n] = e.scene;
}
export async function recursosGente(nombres) {
  const j = await D.json('g/pe/anims.json');
  for (const [k, a] of Object.entries(j)) {
    const ts = Float32Array.from({ length: a.n }, (_, i) => i / (a.n - 1) * a.d), tr = [];
    for (const [c, v] of Object.entries(a.t)) { const [h, p] = c.split('|'), n = h.replace(/ /g, '_'); if (p === 'rotation') tr.push(new THREE.QuaternionKeyframeTrack(n + '.quaternion', ts, v)); else { const q = v.slice(); for (let i = 0; i < q.length; i += 3) q[i] = q[i + 2] = 0; tr.push(new THREE.VectorKeyframeTrack(n + '.position', ts, q)); } }
    clips[k] = new THREE.AnimationClip(k, a.d, tr);
  }
  await D.porTandas(nombres, modelo);
}

const v1 = new V3(), v2 = new V3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), q4 = new THREE.Quaternion();
export class Actor {
  constructor(n, { tinte, escala = 1, mujer = /Female/.test(n) } = {}) {
    this.root = new THREE.Group(); this.modelo = clone(modelos[n]); this.root.add(this.modelo); this.root.scale.setScalar(escala); this.escala = escala; this.mujer = mujer; this.h = {}; this.rep = {}; this.mats = []; this.n = n;
    this.modelo.traverse(o => {
      if (o.isBone || /^(Bip01|dog|donkey|sparrow)/.test(o.name)) { const k = o.name.replace(/^(Bip01|dog|donkey|sparrow)_?/, ''); if (!this.h[k]) { this.h[k] = o; this.rep[k] = o.quaternion.clone(); } }
      if (o.isMesh && tinte) { const f = m => { const c = m.clone(); persona(c, m.userData.piel); c.color.set(tinte); this.mats.push(c); return c; }; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); }
    });
    this.sucio = new Map(); this.mez = new THREE.AnimationMixer(this.modelo); this.ac = {}; this.va = null;
  }
  poner(n, vel = 1, fund = .22) {
    if (this.mujer && clips[n + 'F']) n += 'F'; const a = this.ac[n] ||= this.mez.clipAction(clips[n]); a.timeScale = vel; if (this.va === a) return;
    a.reset().play(); if (this.va) this.va.crossFadeTo(a, fund, false); else a.time = Math.random() * 2; this.va = a;
  }
  paso(dt) { for (const [b, q] of this.sucio) b.quaternion.copy(q); this.sucio.clear(); this.mez.update(dt); this.root.updateMatrixWorld(true); }
  apuntar(h, hijo, dir, k = 1) { const b = this.h[h], c = this.h[hijo]; if (!b || !c) return; b.updateWorldMatrix(true, true); v1.setFromMatrixPosition(c.matrixWorld).sub(v2.setFromMatrixPosition(b.matrixWorld)).normalize(); v2.set(...dir).normalize().applyQuaternion(this.root.getWorldQuaternion(q1)); q2.setFromUnitVectors(v1, v2); if (k < 1) q2.slerp(q1.identity(), 1 - k); this.girar(b, q2); }
  girar(b, q) { if (!this.sucio.has(b)) this.sucio.set(b, b.quaternion.clone()); b.parent.getWorldQuaternion(q3); b.getWorldQuaternion(q4); b.quaternion.copy(q3.invert().multiply(q4.premultiply(q))); b.updateMatrixWorld(true); }
  torcer(h, eje, ang, reposo) { const b = this.h[h]; if (!b) return; if (reposo) { b.quaternion.copy(this.rep[h]); b.updateWorldMatrix(true, false); } this.girar(b, q2.setFromAxisAngle(v1.set(...eje).applyQuaternion(this.root.getWorldQuaternion(q1)), ang)); }
  brazo(l, d, d2 = d, k = 1) { this.apuntar(l + '_UpperArm', l + '_Forearm', d, k); this.apuntar(l + '_Forearm', l + '_Hand', d2, k); }
  pegar(h, o) { this.root.updateMatrixWorld(true); this.root.add(o); this.h[h].attach(o); return o; }
  cabeza() { this.root.updateMatrixWorld(true); return new V3().setFromMatrixPosition(this.h.Head.matrixWorld); }
  soltar() { for (const m of this.mats) m.dispose(); this.mez.stopAllAction(); }
}

// ——— sombra de contacto bajo cada quien ———
export class Huellas {
  constructor(escena, n = 64) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.o = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ ...SOLO, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; void main(){ float d = length(v) * 2.; gl_FragColor = vec4(vec3(.012, .012, .014), .72 * pow(max(0., 1. - d), 1.5)); }' }), n);
    this.o.frustumCulled = false; this.o.renderOrder = 12; this.o.count = 0; this.m = new THREE.Matrix4(); this.e = new THREE.Euler(); escena.add(this.o);
  }
  limpiar() { this.o.count = 0; } poner(x, y, z, s, a = 0, l = 1) { if (this.o.count >= this.o.instanceMatrix.count) return; this.m.makeRotationY(a).scale(v1.set(s, 1, s * l)).setPosition(x, y + .025, z); this.o.setMatrixAt(this.o.count++, this.m); } listo() { this.o.instanceMatrix.needsUpdate = true; }
}

// ——— utilería ———
const TELA = {}; const telaMat = c => TELA[c] ||= parchar(new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: .6 }), { clave: 'tela', rugosidad: 'roughnessFactor = mix(.8, .32, uMojado * uLluvia); diffuseColor.rgb *= .86 + .2 * vn(vW.xz * 9.);', emision: 'totalEmissiveRadiance += diffuseColor.rgb * .10 * (1. - uNoche);' });
const malla = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };
const GP = {}; // geometrías compartidas del paraguas
export function paraguas(color = '#16294d', ancho = 1) {
  if (!GP.palo) {
    GP.palo = new Pieza().tono('#b9bec6', .3, .9, .2).en().tubo([[0, .02, 0], [0, .955, 0]], .0062, 10).tono('#2a1a10', .4, 0, .3).en().tubo([[0, .06, 0], [0, -.02, 0], [.012, -.062, 0], [.045, -.082, 0], [.078, -.062, 0], [.088, -.03, 0]], .0115, 10, 22).tono('#b9bec6', .3, .9, .2).en(0, .945, 0).torno([[.011, 0], [.011, .02], [.0055, .03], [.0045, .075], [0, .082]], 10).geo();
    const N = 8, S = 12, P = [], I = [], R = (t, a) => { const g = (a / Math.PI * 4) % 1, h = 1 - .062 * t * Math.sin(g * Math.PI) ** 1.2; return .6 * Math.sin(t * 1.28) / Math.sin(1.28) * h; }, Y = (t, a) => { const g = (a / Math.PI * 4) % 1; return .95 - .29 * (1 - Math.cos(t * 1.28)) / (1 - Math.cos(1.28)) - .012 * t * Math.sin(g * Math.PI); }, M = N * 6;
    for (let r = 0; r <= S; r++) for (let i = 0; i <= M; i++) { const t = r / S, a = i / M * Math.PI * 2; P.push(Math.cos(a) * R(t, a % (Math.PI * 2 - 1e-6)), Y(t, a % (Math.PI * 2 - 1e-6)), Math.sin(a) * R(t, a % (Math.PI * 2 - 1e-6))); }
    for (let r = 0; r < S; r++) for (let i = 0; i < M; i++) { const a = r * (M + 1) + i, b = a + M + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = GP.copa = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const v = new Pieza().tono('#9ea3aa', .35, .9, .2); for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = []; for (let k = 0; k <= 5; k++) { const t = k / 5; l.push([c * (.6 * Math.sin(t * 1.28) / Math.sin(1.28) - .004), .943 - .29 * (1 - Math.cos(t * 1.28)) / (1 - Math.cos(1.28)), s * (.6 * Math.sin(t * 1.28) / Math.sin(1.28) - .004)]); } v.en().tubo(l, .0022, 5, 10, false); v.en().tubo([[c * .012, .62, s * .012], [c * .33, .835, s * .33]], .0022, 5); } GP.varas = v.geo();
    const C = [[.012, .16], [.026, .2], [.04, .34], [.036, .6], [.02, .86], [.009, .93]].map(p => new THREE.Vector2(...p)), z = GP.cerrado = new THREE.LatheGeometry(C, 32), p = z.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .16 * Math.sin(a * 8 + p.getY(i) * 9); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } z.computeVertexNormals();
  }
  const g = new THREE.Group(), ab = new THREE.Group(), t = telaMat(color), ce = malla(GP.cerrado, t); ab.add(malla(GP.copa, t), malla(GP.varas, materialPieza())); g.add(malla(GP.palo, materialPieza()), ab, ce); ab.scale.set(ancho, 1, ancho); g.userData.abrir = o => { ab.visible = o; ce.visible = !o; }; g.userData.abrir(true); return g;
}

const texLuz = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.12, '#ffffffc8'); r.addColorStop(.4, '#ffffff38'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
export const brillo = (color, s, k = 1) => { const c = new THREE.Color(color).multiplyScalar(k), p = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLuz, color: c, fog: false, toneMapped: false, ...SUMA })); p.scale.setScalar(s); p.renderOrder = 55; return p; };

function mechones(n, largo, color, abre, frente = .4) { // pelo largo y mojado alrededor del cráneo
  const p = new Pieza().tono(color, .3, 0, .1); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.random() * .3, f = Math.cos(a) > .55, L = largo * (f ? frente : 1) * (.7 + Math.random() * .45), r = .085 + Math.random() * .025, P = []; for (let k = 0; k <= 7; k++) { const t = k / 7; P.push([Math.sin(a) * (r * Math.min(1, t * 5 + .15) + abre * t), .14 - .02 * t - L * t * t * .5 - L * t * .5 + (t < .2 ? .02 : 0), Math.cos(a) * (r * Math.min(1, t * 5 + .15) + abre * t) + Math.sin(t * 6 + i) * .014]); } const g = .010 + Math.random() * .008; p.en().tubo(P, t => g * (1 - t ** 3 * .92), 6, 14, false); }
  return malla(p.geo(), materialPieza());
}
function ojos(a, color, s, dz, dy, dx, k = 3) { const h = a.root.worldToLocal(a.cabeza()); for (const l of [-1, 1]) { const e = brillo(color, s, k); e.position.set(h.x + l * dx, h.y + dy, h.z + dz); a.pegar('Head', e); } }
const enCabeza = (a, o, dy = 0, dz = 0) => { const h = a.root.worldToLocal(a.cabeza()); o.position.set(h.x, h.y + dy, h.z + dz); return a.pegar('Head', o); };
const hueso = (a, h) => a.root.worldToLocal(v1.setFromMatrixPosition(a.h[h].matrixWorld)).clone();

export function espanto(t) {
  let a; const oro = p => p.tono('#e0a526', .24, 1, .25);
  if (t === 'sombra') { a = new Actor('Male_Adult_18', { tinte: '#39414f' }); ojos(a, '#ff5a2a', .10, .115, .075, .032); }
  if (t === 'sombra2') { a = new Actor('Female_Adult_12', { tinte: '#3f4a52' }); enCabeza(a, mechones(70, .7, '#0b0c0c', .05, .7), .02, .01); ojos(a, '#ff5a2a', .10, .115, .075, .032); }
  if (t === 'perro') { a = new Actor('Dog_GermanShepard_01', { tinte: '#6d655f', escala: 1.2 }); ojos(a, '#ffc43a', .09, .1, .05, .04); }
  if (t === 'mula') { a = new Actor('Donkey_Grey_01', { tinte: '#8d7c74', escala: 1.62 }); ojos(a, '#ff3a14', .18, .2, -.06, .1, 4); a.cascos = ['L_Hand', 'R_Hand', 'L_Foot', 'R_Foot'].map(b => { const s = brillo('#ff7a1a', .5, 3), p = hueso(a, b); s.position.set(p.x, .06, p.z); a.pegar(b, s); return s; }); }
  if (t === 'llorona') { a = new Actor('Female_Adult_13', { tinte: '#8fb0b4', escala: 1.32 }); enCabeza(a, mechones(130, 1.5, '#0a1110', .15, .8), .02, .01); ojos(a, '#7ff4ff', .14, .12, .07, .033); a.flota = true; }
  if (t === 'sombreron') { // traje negro, sombrero enorme y perros encadenados
    a = new Actor('Business_Male_02', { tinte: '#23242a', escala: 1.42 }); const p = new Pieza().tono('#0d0d10', .75, 0, .35).torno([[0, .17], [.06, .172], [.095, .15], [.108, .02], [.118, .0], [.30, -.018], [.44, -.006], [.47, .02], [.462, .022], [.43, .004], [.30, -.006], [.115, .012]], 48); p.tono('#5a1512', .6, 0, .3).en(0, .012, 0).torno([[.1125, 0], [.1135, .035], [.1085, .036]], 40); enCabeza(a, malla(p.geo(), materialPieza()), .135, .012); ojos(a, '#ffe08a', .11, .118, .072, .032); }
  if (t === 'mohan') {
    a = new Actor('Male_Adult_14', { tinte: '#7f8c62', escala: 1.8 }); enCabeza(a, mechones(150, .95, '#1b130d', .12, .12), .02, .01); const b = mechones(46, .42, '#241810', .03, 1); b.scale.set(.8, 1, .8); enCabeza(a, b, -.1, .045);
    const c = oro(new Pieza()).torno([[.108, 0], [.116, .004], [.118, .05], [.112, .054]], 40); for (let i = 0; i < 13; i++) { const u = (i - 6) * .18, h = .1 + .09 * Math.cos(u * 1.4); c.en(Math.sin(u) * .114, .045, Math.cos(u) * .114, u).perfil([[-.017, 0], [.017, 0], [.012, h * .7], [0, h], [-.012, h * .7]], .006); } enCabeza(a, malla(c.geo(), materialPieza()), .15, .012); ojos(a, '#ffd84a', .12, .115, .075, .032);
    const k = oro(new Pieza()); k.en(0, 0, 0, 0, .35).torno([[.12, 0], [.19, -.012], [.192, -.004], [.12, .008]], 40, -1.5, 1.5); const pe = malla(k.geo(), materialPieza()), n = hueso(a, 'Neck'); pe.position.set(n.x, n.y - .05, n.z - .005); a.pegar('Spine2', pe);
    const st = new THREE.Group(), v = new Pieza().tono('#4a3220', .85, 0, .6).tubo([[0, -.9, 0], [.02, -.3, .015], [-.015, .3, -.01], [.01, .84, 0]], t => .027 - .006 * t, 10, 24); for (let i = 0; i < 4; i++) v.en().tubo([[0, .74, 0], [Math.sin(i * 1.57) * .1, .84, Math.cos(i * 1.57) * .1], [Math.sin(i * 1.57 + .3) * .07, .98, Math.cos(i * 1.57 + .3) * .07]], t => .013 * (1.1 - t), 7, 12); v.tono('#1f9d78', .1, 0, 0, 1.8).en(0, .91, 0).torno([[0, -.07], [.045, -.055], [.07, 0], [.045, .055], [0, .07]], 20); st.add(malla(v.geo(), materialPieza())); const g = brillo('#46ffc8', .9, 2); g.position.y = .91; st.add(g); a.baston = st; a.root.add(st);
  }
  return a;
}
// trote de cuatro patas: diagonales en fase
export function trote(a, f, amp, aviso = 0) {
  const X = [1, 0, 0]; a.root.updateMatrixWorld(true); a.torcer('Neck', X, -.35 * aviso + Math.sin(f * 2) * .05 * amp, true);
  for (const [b, o] of [['L_UpperArm', 0], ['R_UpperArm', Math.PI], ['L_Thigh', Math.PI], ['R_Thigh', 0]]) { const d = /Arm/.test(b), s = Math.sin(f + o); a.torcer(b, X, s * .55 * amp - (d ? aviso * .5 : 0), true); a.torcer(d ? b.replace('UpperArm', 'Forearm') : b.replace('Thigh', 'Calf'), X, Math.max(0, Math.cos(f + o)) * (d ? -.7 : .6) * amp, true); }
  a.torcer('Tail', [0, 0, 1], Math.sin(f * 1.5) * .25, true);
}
export function paloma() { const a = new Actor('Bird_Sparrow_01', { tinte: ['#cfd6e8', '#aab3c8', '#ffffff', '#98a0b4'][Math.random() * 4 | 0] }), s = new THREE.Box3().setFromObject(a.root).getSize(new V3()); a.root.scale.setScalar(.33 / Math.max(s.x, s.z)); return a; }

export function bici() {
  const g = new THREE.Group(), p = new Pieza(), T = (a, b, r) => p.en().tubo([a, b], r, 12); g.ruedas = [-.52, .54].map(z => { const w = new Pieza().tono('#17181a', .85, 0, .6); const aro = (R, r, n) => { const P = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; P.push([0, Math.sin(a) * R, Math.cos(a) * R]); } w.en().tubo(P, r, n, 64, false, true); }; aro(.322, .019, 10); w.tono('#b9bdc2', .3, .9, .45); aro(.298, .009, 6); w.en(0, 0, 0, 0, 0, Math.PI / 2).cil(.018, .018, .07, 12); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, s = i % 2 ? .016 : -.016; w.en().tubo([[s, 0, 0], [0, Math.sin(a) * .296, Math.cos(a) * .296]], .0012, 4, 1, false); } const m = new THREE.Group(); m.position.set(0, .34, z); m.add(malla(w.geo(), materialPieza())); g.add(m); return m; });
  p.tono('#a3201a', .32, .25, .45, -.12); const bb = [0, .3, -.06], sl = [0, .8, -.2]; T(bb, sl, .016); T(bb, [0, .72, .42], .02); T([0, .76, -.18], [0, .8, .4], .0165); T([0, .7, .425], [0, .92, .37], .019); for (const x of [-.045, .045]) { T([x, .34, -.52], [x * .4, .3, -.06], .009); T([x, .34, -.52], [x * .4, .74, -.18], .0075); p.en().tubo([[x, .34, .54], [x, .5, .5], [x * .7, .71, .425]], .0105, 8, 8); }
  p.tono('#b9bdc2', .3, .9, .4); p.en().tubo([[0, .9, .372], [0, .97, .35], [0, .985, .39]], .0115, 8, 8); p.en().tubo([[-.29, 1, .27], [-.2, .985, .36], [0, .985, .392], [.2, .985, .36], [.29, 1, .27]], .0108, 10, 20); T([0, .8, -.2], [0, .87, -.215], .0125); p.en(.05, .3, -.06, 0, 0, Math.PI / 2).torno([[.05, 0], [.09, 0], [.09, .006], [.05, .006]], 32); for (const s of [1, -1]) { p.en().tubo([[.06 * s, .3, -.06], [.07 * s, .3 + .16 * s, -.06]], .008, 8); p.tono('#1c1d1f', .8, 0, .5).en(.115 * s, .3 + .16 * s, -.06).caja(.09, .018, .06, .006).tono('#b9bdc2', .3, .9, .4); }
  p.tono('#17181a', .7, 0, .4); for (const s of [1, -1]) p.en().tubo([[.29 * s, 1, .27], [.2 * s, .99, .345]], .016, 10); p.en(0, .885, -.2).caja(.15, .05, .1, .02); p.en(0, .885, -.09).caja(.055, .038, .2, .016); p.tono('#c81f18', .35, 0, .3, .6).en(0, .74, -.3).caja(.05, .03, .02, .006); g.add(malla(p.geo(), materialPieza())); return g;
}
