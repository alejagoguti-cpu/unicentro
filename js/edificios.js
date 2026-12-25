// Edificios reales: muros con fotos de fachadas bogotanas, vidrio hundido, mugre, cubiertas, aleros y cornisas.
import { reemplazado } from './fuera.js';
import * as THREE from 'three';
import { U, HI, parchar } from './luz.js';
import { ORTO } from './suelo.js';
import { terreno } from './suelo.js';

export const muros = { malla: new Map(), lado: 8 }; // índice espacial de muros a ras de piso para choques
const MURO_V = `attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec3 aD; varying vec3 vD; varying vec4 vA; varying vec4 vB; varying vec4 vC;`;
const MURO_F = /* glsl */`
uniform sampler2DArray uFac; uniform sampler2DArray uBaj; varying vec3 vD; uniform sampler2D uPisos; uniform float uFotos; varying vec4 vA; varying vec4 vB; varying vec4 vC;
float gVid, gLuz; vec3 gLuzC;
// v de la foto para una altura relativa t: planta baja, pisos que se repiten y remate
float pisoV(float t, float a, float m, vec2 bp, float M){ m = floor(m + .5); M = floor(M + .5);
  if (a > .995) return t; if (t < a) return t / a * bp.x; float s = (t - a) / (1. - a) * m, c = min(floor(s), m - 1.), f = clamp(s - c, 0., 1.);
  float j = c > m - 1.5 ? M - 1. : mod(c, max(M - 1., 1.)); return bp.x + (j + f) * bp.y;
}`;
function materialMuro(facTex, pisosTex, nFotos, bajTex) {
  const m = new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide });
  return parchar(m, {
    clave: 'muro', uni: { uFac: { value: facTex }, uPisos: { value: pisosTex }, uFotos: { value: nFotos }, uBaj: { value: bajTex } }, vCab: MURO_V, vMundo: 'vA = aA; vB = aB; vC = aC; vD = aD;', fCab: MURO_F,
    color: `
      float capa = floor(vB.x + .5), tipo = vB.y, seed = vC.x / 255., dist = length(vW - cameraPosition), h = max(gAlto, 0.); gVid = 0.; gLuz = 0.; vec4 f; vec2 uvp;
      vec3 T = normalize(cross(vec3(0., 1., 0.), vec3(vNormalM.x, 0., vNormalM.z))), Vw = normalize(cameraPosition - vW), Nw = normalize(vec3(vNormalM.x, 0., vNormalM.z)); if (dot(Vw, Nw) < 0.) Nw = -Nw;
      vec2 ub = vec2(vD.x, 1. - clamp(vA.y / max(vD.z, .01), 0., 1.)), ubx = dFdx(vec2(vD.x, -vA.y / max(vD.z, .01))), uby = dFdy(vec2(vD.x, -vA.y / max(vD.z, .01))); float bajo = step(-.5, vD.y) * step(vA.y, vD.z), mL = dot(vW, T);
      if (bajo > .5) { f = textureGrad(uBaj, vec3(ub, floor(vD.y + .5)), ubx, uby); f.a = 1.; uvp = ub; gLuz = texelFetch(uPisos, ivec2(int(vD.y + .5), 1), 0).x * uNoche; gLuzC = f.rgb * f.rgb * vec3(2.6, 2.2, 1.7); f.rgb *= mix(.35, 1., smoothstep(0., .035, (vD.z - vA.y) * vA.z)); }
      else if (tipo < .5) {
        vec4 P = texelFetch(uPisos, ivec2(int(capa), 0), 0); vec2 bp = P.xy; float M = P.z * 255., a = vB.z, mm = vB.w; float t = clamp(vA.y, 0., 1.);
        uvp = vec2(vA.x, 1. - pisoV(t, a, mm, bp, M)); vec2 g0 = vec2(vA.x, a > .995 ? vA.y : (vA.y / (1. - a) * mm * bp.y)); vec2 dx = dFdx(g0), dy = dFdy(g0);
        f = textureGrad(uFac, vec3(uvp, capa), dx, dy);
        float vid = smoothstep(.80, .70, f.a) * step(.2, f.a);
        // el vidrio queda hundido unos 12 cm: se busca lo que se ve detrás del plano del muro
        if (dist < 42. && uCalidad > .5) {
          float cz = max(dot(Vw, Nw), .18), hu = .13 * smoothstep(42., 20., dist); vec2 dm = -vec2(dot(Vw, T), Vw.y) / cz * hu; vec2 du = vec2(dm.x / max(vA.w, .3) * vC.w, a > .995 ? -dm.y / vA.z : -dm.y / vA.z / (1. - a) * mm * bp.y);
          if (vid > .5) { vec4 q = textureGrad(uFac, vec3(uvp + du, capa), dx, dy); float v2 = smoothstep(.80, .70, q.a) * step(.2, q.a); if (v2 < .5) { f.rgb = q.rgb * .42; vid = 0.; f.a = 1.; } else f = q; }
        }
        if (f.a < .2) discard; gVid = vid;
        ivec2 tz = textureSize(uFac, 0).xy; float id = floor(texelFetch(uFac, ivec3(ivec2(fract(uvp) * vec2(tz)), int(capa)), 0).a * 255. + .5); float fino = 1. - smoothstep(.15, .6, length(vec2(dFdx(uvp.x), dFdy(uvp.y))) * 40.); float enc = vid * mix(.16, step(.84, h11(id * 3.7 + floor(vC.x + .5) * 1.3 + capa)), fino); gLuz = enc * uNoche; gLuzC = mix(vec3(1., .72, .42), vec3(.82, .92, 1.), step(.72, h11(id + 9.)) * fino);
        gLuzC *= .35 + 1.3 * f.rgb;
        // muros de ladrillo sin foto cercana: el ladrillo real se pone a su tamaño
        float br = smoothstep(.86, .90, f.a) * (1. - smoothstep(.95, .97, f.a)); if (br > .01) { vec3 lq = texture(uFac, vec3(vec2(mL, -vW.y) / 1.65, uFotos)).rgb / textureLod(uFac, vec3(.5, .5, uFotos), 12.).rgb; f.rgb *= mix(vec3(1.), mix(vec3(dot(lq, vec3(.33))), lq, .6), br); }
      } else {
        const float TAM[8] = float[8](1.5, 1.85, 2.9, 2.9, 2.3, .88, 3., 1.9); float es_ = 2.4 / TAM[int(clamp(capa, 0., 7.))]; uvp = vec2(vA.x, -vA.y * vA.z / 2.4) * es_; float l = uFotos + capa; f = texture(uFac, vec3(uvp, l)); vec3 f2 = texture(uFac, vec3(uvp * .37 + .31, l)).rgb; f.rgb = mix(f.rgb, f2, smoothstep(.4, .7, vn(vec2(vA.x, vA.y * vA.z / 2.4) * .7)) * .5); f.a = 1.;
        f.rgb *= mix(vec3(1.), mix(vec3(1.1, .93, .8), vec3(.86, .95, 1.06), seed), .5);
      }
      vec3 c = f.rgb; { float l_ = dot(c, vec3(.3, .59, .11)), s_ = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)); c = mix(c, vec3(l_), .12 + .42 * smoothstep(.10, .42, s_)); } float muro = 1. - gVid;
      // variación por casa, mugre: salpicadura del piso, chorreaduras bajo el alero, manchas de humedad
      c *= .84 + .3 * seed; float sx = vA.x * (tipo < .5 ? max(vA.w, .3) : 2.4) + seed * 40.;
      float ma = fbm(vec2(sx * .55, h * .5 + seed * 9.)); c *= mix(1., .7 + .5 * ma, muro * .75);
      float sal = smoothstep(.95 + .5 * vn(vec2(sx * 1.3, 3.)), .0, h); c = mix(c, c * vec3(.42, .39, .34), sal * .72 * muro);
      float cae = vA.z * (1. - vA.y), cho = smoothstep(.45, .85, vn(vec2(sx * 3.2, h * .18 + seed * 5.))) * smoothstep(3.4 * (.3 + seed), .1, cae); c = mix(c, c * vec3(.4, .4, .38), cho * .62 * muro * (vC.y > .5 ? 1.2 : .8));
      if (vC.y > .5 && vC.y < 2.5) c = mix(c, c * vec3(.5, .56, .42), smoothstep(.5, .8, fbm(vec2(sx * .4, h * .35 + 5.))) * .5);
      c = mix(c, c * vec3(.62, .64, .66), muro * uMojado * smoothstep(.35, .75, ma + .25 * smoothstep(1.2, 0., h)) * .6);
      diffuseColor.rgb = c;`,
    normal: `if (dist < 26. && uCalidad > .5) { float l0 = dot(f.rgb, vec3(.33)); vec2 dl = vec2(dFdx(l0), dFdy(l0)); vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition); vec3 r1 = cross(py, normal), r2 = cross(normal, px); float dt_ = dot(px, r1); vec3 gr = sign(dt_) * (dl.x * r1 + dl.y * r2); normal = normalize(abs(dt_) * normal + gr * .02 * muro * smoothstep(26., 8., dist)); }`,
    rugosidad: 'roughnessFactor = mix(mix(.93, .6, uMojado * smoothstep(.5, .8, ma)), .07, gVid);',
    emision: 'totalEmissiveRadiance += gLuz * gLuzC * 1.5;',
    ao: 'gAO *= 1.; cv *= mix(.72, 1., smoothstep(0., 1.1, gAlto)); cv = mix(cv, cv * vec3(1.15), gVid);',
  });
}

export function crearEdificios(tabla, escena, facTex, meta, capas, bajTex) {
  const A0 = 0, m = tabla('mur'), y = tabla('muy'), u = tabla('muu'), fi = tabla('muf')[0], mub = tabla('mub'), frp = tabla('frp'), mc = tabla('muc'), fr = tabla('fre'), fb = tabla('frb'), n = m.n, F = new THREE.Vector2();
  const pisos = new Uint8Array(256 * 4); // b y p de cada foto (8 bits bastan) y número de pisos altos
  const pf = new Float32Array(256 * 8), AB = new Set([1, 6, 24, 25, 29, 31, 44, 45, 46, 47, 50, 51, 56, 58, 73]); meta.bajos.forEach((id, i) => { pf[(256 + i) * 4] = AB.has(id) ? 1.5 : 0; }); meta.fotos.forEach((id, i) => { const c = capas.find(q => q.i === id); pf.set([c.b, c.p, Math.max(c.F - 1, 1) / 255, 0], i * 4); });
  const pt = new THREE.DataTexture(pf, 256, 2, THREE.RGBAFormat, THREE.FloatType); pt.needsUpdate = true;
  const mat = materialMuro(facTex, pt, meta.fotos.length, bajTex), sombra = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, depthPacking: THREE.RGBADepthPacking });
  // por bloques de 160 m para descartar lo que no se ve
  const B = 160, bl = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor((m[0][i] / 32 + 1024) / B) * 64 + Math.floor((m[1][i] / 32 + 1024) / B); let l = bl.get(k); if (!l) bl.set(k, l = []); l.push(i); }
  const oculto = new Uint8Array(n); for (let i = 0; i < n; i++) { const x0 = m[0][i] / 32, z0 = m[1][i] / 32, x1 = m[2][i] / 32, z1 = m[3][i] / 32, l = Math.hypot(x1 - x0, z1 - z0) || .01; if (reemplazado((x0 + x1) / 2 - (z1 - z0) / l * .2, (z0 + z1) / 2 + (x1 - x0) / l * .2)) oculto[i] = 1; }
  const rem = { teja: [], lam: [], cor: [] }, L = muros.lado; muros.malla.clear();
  for (const lista of bl.values()) {
    const c = lista.length, pos = new Float32Array(c * 12), nor = new Int8Array(c * 16), a = new Float32Array(c * 16), b = new Uint8Array(c * 16), d = new Uint8Array(c * 16), ix = new Uint32Array(c * 6), e = new Float32Array(c * 12); let v = 0;
    for (const i of lista) {
      const x0 = m[0][i] / 32, z0 = m[1][i] / 32, x1 = m[2][i] / 32, z1 = m[3][i] / 32, f = fi[i], fy = fr[0][f] / 50, fh = fr[1][f] / 100, l = Math.hypot(x1 - x0, z1 - z0) || .01, u0 = u[0][i] / 2048, u1 = u[1][i] / 2048, nx = (z1 - z0) / l, nz = -(x1 - x0) / l, mpu = l / Math.max(Math.abs(u1 - u0), 1e-3), es = u1 < u0 ? 0 : 1, cl = mc[0][i];
      const P = [[x0, y[0][i] / 50, z0, u0], [x1, y[1][i] / 50, z1, u1], [x0, y[2][i] / 50, z0, u0], [x1, y[3][i] / 50, z1, u1]];
      P.forEach((p, q) => { const k = v + q; pos.set([p[0], p[1], p[2]], k * 3); nor.set([nx * 127, 0, nz * 127], k * 4); a.set([p[3], (p[1] - fy) / fh, fh, mpu], k * 4); b.set([fb[0][f], fb[1][f], fb[2][f], fb[3][f]], k * 4); d.set([fb[4][f], cl, fb[5][f], es], k * 4); e.set([mub[q % 2][i] / 1024, frp[0][f] - 1, frp[1][f] / 255], k * 3); });
      if (!oculto[i]) ix.set([v, v + 2, v + 1, v + 1, v + 2, v + 3], v / 4 * 6); v += 4;
      const g0 = terreno(x0, z0), g1 = terreno(x1, z1); if (Math.min(y[0][i] / 50 - g0, y[1][i] / 50 - g1) < 1.7 && Math.max(Math.abs(x0), Math.abs(z0)) < HI + 20) { // muro que estorba a pie
        const ax = Math.min(x0, x1), bx = Math.max(x0, x1), az = Math.min(z0, z1), bz = Math.max(z0, z1), s = [x0, z0, x1, z1, nx, nz];
        for (let gx = Math.floor(ax / L); gx <= Math.floor(bx / L); gx++) for (let gz = Math.floor(az / L); gz <= Math.floor(bz / L); gz++) { const k = gx * 4096 + gz; let q = muros.malla.get(k); if (!q) muros.malla.set(k, q = []); q.push(s); }
      }
      if (mc[1][i] && l > .25 && !oculto[i]) (mc[1][i] === 1 ? rem.cor : mc[1][i] === 2 ? rem.teja : rem.lam).push([x0, z0, x1, z1, y[2][i] / 50, y[3][i] / 50, nx, nz, l, fb[4][f] / 255]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aA', new THREE.BufferAttribute(a, 4)); g.setAttribute('aB', new THREE.BufferAttribute(b, 4)); g.setAttribute('aC', new THREE.BufferAttribute(d, 4)); g.setAttribute('aD', new THREE.BufferAttribute(e, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    // la fracción de planta baja viaja en 0..255
    const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; o.renderOrder = 0; escena.add(o);
  }
  mat.onBeforeCompile = (orig => s => { orig(s); s.vertexShader = s.vertexShader.replace('vB = aB;', 'vB = aB; vB.z = aB.z / 255.; vNormalM = normal;').replace('varying vec4 vC;', 'varying vec4 vC; varying vec3 vNormalM;'); s.fragmentShader = s.fragmentShader.replace('varying vec4 vC;', 'varying vec4 vC; varying vec3 vNormalM;'); s.fragmentShader = s.fragmentShader.replace('vC.w', '(vC.w * 2. - 1.)'); })(mat.onBeforeCompile);
  crearCubiertas(tabla, escena); crearRemates(rem, escena); return mat;
}

function crearCubiertas(tabla, escena) {
  const v = tabla('tev'), t = tabla('ten'), pos = [], tipo = [], ix = []; let o = 0; const B = 200, bl = new Map(), hoyos = [];
  const N = t.n; let i = 0;
  while (i < N) {
    const r = [], tp = t[2][i], ini = i; do { const c = t[0][i], a = []; for (let q = 0; q < c; q++) a.push(new THREE.Vector3(v[0][o + q] / 32, v[2][o + q] / 50, v[1][o + q] / 32)); r.push(a); o += c; i++; } while (i < N && t[1][i] > 0);
    const c = r[0].map(p => new THREE.Vector2(p.x, p.z)), hs = r.slice(1).map(h => h.map(p => new THREE.Vector2(p.x, p.z))); let tri; try { tri = THREE.ShapeUtils.triangulateShape(c, hs); } catch { continue; }
    { let cx = 0, cz = 0; for (const p of r[0]) { cx += p.x; cz += p.z; } if (reemplazado(cx / r[0].length, cz / r[0].length) || r[0].filter(p => reemplazado(p.x, p.z)).length > r[0].length * .7) continue; }
    const k = Math.floor((r[0][0].x + 1024) / B) * 64 + Math.floor((r[0][0].z + 1024) / B); let g = bl.get(k); if (!g) bl.set(k, g = { p: [], t: [], i: [] }); const b0 = g.p.length / 3, todos = r.flat(); for (const p of todos) { g.p.push(p.x, p.y, p.z); g.t.push(tp); }
    for (const [a, b, d] of tri) { const A = todos[a], C = todos[b], D = todos[d], s = (C.x - A.x) * (D.z - A.z) - (C.z - A.z) * (D.x - A.x); s > 0 ? g.i.push(b0 + a, b0 + d, b0 + b) : g.i.push(b0 + a, b0 + b, b0 + d); }
  }
  const tj = tabla('tjv'); for (let q = 0; q + 2 < tj.n; q += 3) {
    const P = [0, 1, 2].map(w => [tj[0][q + w] / 32, tj[2][q + w] / 50, tj[1][q + w] / 32]); if (reemplazado((P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][2] + P[1][2] + P[2][2]) / 3)) continue; const k = Math.floor((P[0][0] + 1024) / B) * 64 + Math.floor((P[0][2] + 1024) / B); let g = bl.get(k); if (!g) bl.set(k, g = { p: [], t: [], i: [] });
    const b0 = g.p.length / 3, s = (P[1][0] - P[0][0]) * (P[2][2] - P[0][2]) - (P[1][2] - P[0][2]) * (P[2][0] - P[0][0]); P.forEach(p => { g.p.push(...p); g.t.push(3); }); s > 0 ? g.i.push(b0, b0 + 2, b0 + 1) : g.i.push(b0, b0 + 1, b0 + 2);
  }
  const m = parchar(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide, flatShading: true }), {
    clave: 'cubierta', vCab: 'attribute float aT; varying float vT;', vMundo: 'vT = aT;', fCab: ORTO + 'varying float vT;',
    color: `vec3 fn = normalize(cross(dFdx(vW), dFdy(vW))); if (fn.y < 0.) fn = -fn; vec2 dn = length(fn.xz) > .035 ? normalize(fn.xz) : uPhi; vec2 pq = vec2(dot(vW.xz, vec2(-dn.y, dn.x)), dot(vW.xz, dn)); float dist = length(vW - cameraPosition), cer = smoothstep(130., 25., dist);
      vec3 c = orto(vW.xz); if (vT > 2.5) c = mix(vec3(.27, .105, .055), vec3(.34, .16, .09), vn(vW.xz * .35)); float l = dot(c, vec3(.3, .59, .11)); int cp = vT < .5 ? 1 : vT < 1.5 || vT > 2.5 ? 8 : 9; vec2 s = pq / (cp == 1 ? 3.4 : cp == 8 ? 2. : 2.4); if (cp == 9) s = s.yx * vec2(1., 1.);
      vec3 dt = texture(uDetC, vec3(s, float(cp))).rgb / .21, nn = texture(uDetN, vec3(s, float(cp))).rgb; c = mix(c, c * dt, cer * (cp == 8 ? .75 : .6)); c = max(c, vec3(.02)); c *= .8 + .35 * fbm(vW.xz * .8); if (cp == 9) c = mix(c, vec3(.23, .1, .05) * dt, smoothstep(.58, .78, fbm(vW.xz * .45 + 2.)) * .55);
      float ch = smoothstep(.6, .72, fbm(vW.xz * .4 + 9.)) * uMojado * step(vT, .5); diffuseColor.rgb = c * mix(1., .62, uMojado) * mix(1., .7, ch);`,
    rugosidad: 'roughnessFactor = mix(mix(.92, .4, uMojado), .06, ch);',
    normal: '{ vec3 nw = inverseTransformDirection(normal, viewMatrix); vec2 q = (nn.rg * 2. - 1.) * cer * (1. - ch); if (cp == 9) q = q.yx; nw = normalize(nw + vec3(-dn.y, 0., dn.x) * q.x * .9 + vec3(dn.x, 0., dn.y) * -q.y * .9); normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); }',
  });
  for (const g of bl.values()) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); q.setAttribute('aT', new THREE.Float32BufferAttribute(g.t, 1)); q.setIndex(g.i); q.computeVertexNormals(); const me = new THREE.Mesh(q, m); me.castShadow = me.receiveShadow = true; me.renderOrder = 1; escena.add(me); }
  // parte de abajo de los voladizos
  const sv = tabla('sov'), sn = tabla('son')[0], p = [], x = []; o = 0; for (const c of sn) { const a = []; for (let q = 0; q < c; q++) a.push([sv[0][o + q] / 32, sv[2][o + q] / 50, sv[1][o + q] / 32]); o += c; if (reemplazado(a.reduce((s, q) => s + q[0], 0) / a.length, a.reduce((s, q) => s + q[2], 0) / a.length)) continue; let tri; try { tri = THREE.ShapeUtils.triangulateShape(a.map(q => new THREE.Vector2(q[0], q[2])), []); } catch { continue; } const b = p.length / 3; a.forEach(q => p.push(...q)); tri.forEach(q => x.push(b + q[0], b + q[1], b + q[2])); }
  if (p.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const nn = new Float32Array(p.length); for (let q = 1; q < nn.length; q += 3) nn[q] = -1; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(x);
    escena.add(new THREE.Mesh(g, parchar(new THREE.MeshStandardMaterial({ color: '#8d877c', roughness: .95, side: THREE.DoubleSide }), { clave: 'sofito', color: 'diffuseColor.rgb *= .5 + .7 * fbm(vW.xz * 1.7);', ao: 'cv *= .5;', normal: 'normal = normalize(vNormal);' }))); }
}

function crearRemates(rem, escena) {
  const hacer = (L, sal, gr, caida, color, tipo) => { // plancha saliente con canto y cara inferior
    if (!L.length) return; const p = [], n = [], s = [], x = [];
    for (const [x0, z0, x1, z1, y0, y1, nx, nz, l, sd] of L) {
      const d = sal * (.8 + sd * .5), t = gr, tx = (x1 - x0) / l, tz = (z1 - z0) / l, e = Math.min(.05, l * .1), ax = x0 - tx * e, az = z0 - tz * e, bx = x1 + tx * e, bz = z1 + tz * e, k = p.length / 3, dy = -caida * d, ar = tipo === 'cor' ? .02 : .03;
      const q = [[ax - nx * .12, y0 + ar + t, az - nz * .12], [bx - nx * .12, y1 + ar + t, bz - nz * .12], [ax + nx * d, y0 + ar + t + dy, az + nz * d], [bx + nx * d, y1 + ar + t + dy, bz + nz * d], [ax + nx * d, y0 + ar + dy, az + nz * d], [bx + nx * d, y1 + ar + dy, bz + nz * d], [ax - nx * .02, y0 + ar, az - nz * .02], [bx - nx * .02, y1 + ar, bz - nz * .02], [ax - nx * .12, y0 + ar, az - nz * .12], [bx - nx * .12, y1 + ar, bz - nz * .12]];
      const up = [nx * caida, 1, nz * caida], cara = (a, b, c, e2, nn) => { const o = p.length / 3; [a, b, c, e2].forEach((i, w) => { p.push(...q[i]); n.push(...nn); s.push(w % 2 ? l : 0, w < 2 ? 0 : 1, sd); }); x.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); };
      cara(0, 1, 2, 3, up); cara(2, 3, 4, 5, [nx, 0, nz]); cara(4, 5, 6, 7, [0, -1, 0]); if (tipo === 'cor') cara(8, 9, 0, 1, [-nx, 0, -nz]);
      for (const [a, b, c, e2, w] of [[2, 4, 0, 6, -1], [3, 5, 1, 7, 1]]) cara(a, b, c, e2, [tx * w, 0, tz * w]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 3)); g.setIndex(x);
    const m = parchar(new THREE.MeshStandardMaterial({ color, roughness: .9, side: THREE.DoubleSide }), {
      clave: 'remate' + tipo, vCab: 'attribute vec3 aS; varying vec3 vS;', vMundo: 'vS = aS;', fCab: ORTO + 'varying vec3 vS;',
      color: tipo === 'cor' ? 'diffuseColor.rgb *= (.55 + .55 * vS.z) * (.55 + .6 * fbm(vec2(vS.x * 2. + vS.z * 30., vS.y * .7)));' : tipo === 'teja' ? 'vec3 dt = texture(uDetC, vec3(vS.x / 2., vS.y * .22, 8.)).rgb / .21; float on = abs(fract(vS.x / .21) - .5); diffuseColor.rgb = mix(vec3(.26, .1, .05), vec3(.34, .17, .1), vS.z) * dt * (.6 + .9 * on) * (.6 + .5 * fbm(vW.xz * 2.));' : 'float on = .5 + .5 * sin(vS.x * 41.); diffuseColor.rgb = mix(vec3(.3, .31, .3), vec3(.24, .13, .08), smoothstep(.45, .7, fbm(vW.xz * 1.1 + vS.z * 9.))) * (.65 + .5 * on);',
      rugosidad: 'roughnessFactor = mix(.9, .45, uMojado); diffuseColor.rgb *= mix(1., .7, uMojado);', normal: 'normal = normalize(vNormal);',
    });
    const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; escena.add(o);
  };
  hacer(rem.teja, .46, .09, .35, '#ffffff', 'teja'); hacer(rem.lam, .3, .035, .14, '#ffffff', 'lam'); hacer(rem.cor, .1, .11, .05, '#a39d92', 'cor');
}
