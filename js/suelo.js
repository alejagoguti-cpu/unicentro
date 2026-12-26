// Terreno, calzadas con sardinel y suelo mojado sobre la ortofoto.
import * as THREE from 'three';
import { U, HI, HO, G, parchar } from './luz.js';
import { datos } from './datos.js';
import { TRAMOS, BORDE, CORTES, centro, coseno, alCanal, hondura, datosEje } from './eje.js';

const NT = 227, PT = 8, T0 = -904;
let ter, sdf, cls, alt, nAlt;
export const suelo = { A0: 0, alturas: () => ({ alt, n: nAlt }) };

function terBi(x, z) { // bicúbico suave (Catmull-Rom) para que no se vean facetas
  const u = Math.min(Math.max((x - T0) / PT, 1), NT - 2.001), v = Math.min(Math.max((z - T0) / PT, 1), NT - 2.001), i = u | 0, j = v | 0, a = u - i, b = v - j;
  const w = t => [-.5 * t + t * t - .5 * t * t * t, 1 - 2.5 * t * t + 1.5 * t * t * t, .5 * t + 2 * t * t - 1.5 * t * t * t, -.5 * t * t + .5 * t * t * t], p = w(a), q = w(b); let s = 0;
  for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) s += ter[(j + m - 1) * NT + i + n - 1] * p[n] * q[m];
  return s;
}
// rampa de servicio del hotel: baja desde el patio hasta el patio de maniobras y vuelve a salir a la calle 127 (medida en el ortofoto)
const RX = [-314, -265], ND = [[-314, -302.6], [-306, -302.6], [-302.5, -300.4], [-290.6, -299.9], [-290.5, -303.0], [-279.1, -303.0], [-279, -298.9], [-272, -297.9], [-265, -297.3]];
export const rampa = { x0: RX[0], x1: RX[1], borde: ND, sur: x => -292.6 + .1156 * (x + 265), norte: x => { for (let i = 1; i < ND.length; i++) if (x <= ND[i][0]) { const a = ND[i - 1], b = ND[i]; return a[1] + (b[1] - a[1]) * Math.max(0, x - a[0]) / (b[0] - a[0]); } return ND.at(-1)[1]; }, hondo: x => { const s = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }; return 1.85 * Math.min(s((-265 - x) / 22), s((x + 314) / 13)); }, dentro: (x, z) => x > RX[0] && x < RX[1] && z < rampa.sur(x) && z > rampa.norte(x) };
export function terreno(x, z) { if (z < -215 && z > -360) { const d = Math.abs(alCanal(x, z)); if (d < BORDE) return llano(x, z) - hondura(d); } return rampa.dentro(x, z) ? llano(x, z) - rampa.hondo(x) : llano(x, z); }
export function llano(x, z) {
  const u = Math.min(Math.max((x - T0) / PT, 0), NT - 1.001), v = Math.min(Math.max((z - T0) / PT, 0), NT - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * NT + i;
  return (ter[o] * (1 - a) + ter[o + 1] * a) * (1 - b) + (ter[o + NT] * (1 - a) + ter[o + NT + 1] * a) * b;
}
export function via(x, z) { // distancia firmada al borde de la calzada en metros (+ adentro)
  const u = (x + HI) / (HI * 2) * 2048 - .5, v = (z + HI) / (HI * 2) * 2048 - .5; if (u < 0 || v < 0 || u > 2046 || v > 2046) return -2;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * 2048 + i; return ((sdf[o] * (1 - a) + sdf[o + 1] * a) * (1 - b) + (sdf[o + 2048] * (1 - a) + sdf[o + 2049] * a) * b - 128) / 50;
}
const claseFoto = (x, z) => { const i = (x + HI) / (HI * 2) * 2048 | 0, j = (z + HI) / (HI * 2) * 2048 | 0; return i < 0 || j < 0 || i > 2047 || j > 2047 ? 12 : cls[j * 2048 + i]; };
// el canal es concreto (13) y todo el separador que lo rodea es pasto (9), aunque la foto aérea tenga sombra de árboles
export const clase = (x, z) => { const c = claseFoto(x, z); if (z > -215 || z < -360 || c === 12) return c; const d = Math.abs(alCanal(x, z)); return d < 4.2 ? 13 : d < 13 && via(x, z) < 0 ? 9 : c; };
export function piso(x, z) { const d = via(x, z), y = terreno(x, z); return y - .14 * Math.min(1, Math.max(0, d * 5 + .5)); }
export const edificado = (x, z) => { const i = (x + HO) / (HO * 2) * nAlt | 0, j = (z + HO) / (HO * 2) * nAlt | 0; return i < 0 || j < 0 || i >= nAlt || j >= nAlt ? 0 : alt[j * nAlt + i] * .4; };

export const ORTO = /* glsl */`
uniform sampler2DArray uOrto, uDetC, uDetN; uniform sampler2D uEnt; uniform highp usampler2D uCls; uniform vec2 uPhi; uniform float uHuecos;
vec3 orto(vec2 p){
  vec2 g = (p + ${G(HI)}) / 409.6, dx = dFdx(g), dy = dFdy(g), c = floor(g); vec2 e = (p + 1536.) / 3072.;
  vec3 q = textureGrad(uEnt, clamp(e, .001, .999), dFdx(e), dFdy(e)).rgb;
  if (c.x >= 0. && c.y >= 0. && c.x < 3. && c.y < 3.) { vec3 f = textureGrad(uOrto, vec3(clamp(g - c, .0003, .9997), c.x + c.y * 3.), dx, dy).rgb; vec2 b = abs(p) - ${G(HI - 9)}; q = mix(f, q, smoothstep(0., 8., max(b.x, b.y))); }
  return q;
}
int claseEn(vec2 p){ ivec2 i = ivec2(floor((p + ${G(HI)}) / ${G(HI * 2)} * 2048.)); if (i.x < 0 || i.y < 0 || i.x > 2047 || i.y > 2047) return 0; return int(texelFetch(uCls, i, 0).r); }
float viaEn(vec2 p){ vec2 q = (p + ${G(HI)}) / ${G(HI * 2)}; return any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.))) ? -1.5 : (texture2D(uSdf, q).r * 255. - 128.) / 50.; }
`;
// capa de detalle, tamaño en metros, cuánto se encharca y rugosidad por clase de suelo
const MATS = [[6, 2.4, .35, .95], [0, 3.2, 1, .82], [1, 3.4, 1, .8], [2, 2, .7, .78], [6, 2.4, 1.15, .95], [1, 2.6, .75, .82], [2, 2, .55, .78], [3, 2.4, .6, .8], [4, 2.4, .6, .75], [5, 1.8, .12, .97], [6, 2.4, 1, .96], [6, 2.4, 1, .9], [7, 2.2, .4, .85], [0, 3.2, .8, .8], [0, 3.2, 1, .82]];
const SUELO_F = /* glsl */`
${ORTO}
uniform float uCapa; // 1 andén, 0 calzada, 2 rampa
uniform sampler2D uLote, uLoteA; const vec4 LOTE = vec4(-256., -342., 84., 64.);
uniform highp sampler2D uCanal;
float canalD(vec2 p){ // distancia con signo al eje del canal; 99 donde va cubierto
  if (p.y > -215. || p.y < -360. || !(${TRAMOS.map(t => `p.x > ${G(t[0])} && p.x < ${G(t[1])}`).join(' || ')})) return 99.;
  float u = p.x + 620.; int i = int(floor(u)); vec2 a = mix(texelFetch(uCanal, ivec2(i, 0), 0).rg, texelFetch(uCanal, ivec2(i + 1, 0), 0).rg, fract(u)); return (p.y - a.x) * a.y; }
float nRampa(float x){ if (x < -306.00) return mix(-302.60, -302.60, (x - (-314.00)) / 8.00); if (x < -302.50) return mix(-302.60, -300.40, (x - (-306.00)) / 3.50); if (x < -290.60) return mix(-300.40, -299.90, (x - (-302.50)) / 11.90); if (x < -290.50) return mix(-299.90, -303.00, (x - (-290.60)) / 0.10); if (x < -279.10) return mix(-303.00, -303.00, (x - (-290.50)) / 11.40); if (x < -279.00) return mix(-303.00, -298.90, (x - (-279.10)) / 0.10); if (x < -272.00) return mix(-298.90, -297.90, (x - (-279.00)) / 7.00); if (x < -265.00) return mix(-297.90, -297.30, (x - (-272.00)) / 7.00); return -297.3; }
const vec4 MATS[15] = vec4[15](${MATS.map(m => `vec4(${m.map(v => v.toFixed(3)).join(',')})`).join(',')});
vec3 gN; float gRug, gCharco;
// charcos: huella de ruido grande + bordes de sardinel + relieve fino del material
float charco(vec2 p, float h, float k, float borde){
  float a = fbm(p * .17 + 3.) * .62 + fbm(p * .63) * .38; float c = smoothstep(.505, .60, a + (k - 1.) * .11 + (1. - h) * .10 - .045);
  float cuneta = smoothstep(.62, .05, borde) * step(0., borde) * smoothstep(.34, .6, vn(p * .21 + 9.)); return clamp(max(c, cuneta * .95) * uMojado * step(.3, k), 0., 1.);
}
`;
let tEje; const eje = () => { if (!tEje) { const q = datosEje(); tEje = { value: datos(q.a, q.n, 1, THREE.RGBAFormat, THREE.FloatType) }; } return tEje; };
export function materialSuelo(capa) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  return parchar(m, {
    clave: 'suelo' + capa, uni: { uCapa: { value: capa }, uCanal: eje(), uLote: U.uLote, uLoteA: U.uLoteA }, fCab: SUELO_F,
    color: `
      vec2 p = vW.xz; float dv = viaEn(p), dist = length(vW - cameraPosition);
      if (uCapa > .5 && uCapa < 2.5 && dv > 0.) discard; float cds = canalD(p), cd = abs(cds), pasto = 0., agua = 0.; if (uCapa < 1.5 && cd < 5.68) discard;
      if (uCapa < 1.5 && p.x > -314. && p.x < -265. && p.y < -292.6 + .1156 * (p.x + 265.) && p.y > nRampa(p.x)) discard;
      float pat = 0., lote = 0.; vec2 ul = (p - LOTE.xy) / LOTE.zw; if (uCapa > .5 && all(greaterThan(ul, vec2(0.))) && all(lessThan(ul, vec2(1.)))) lote = textureLod(uLoteA, ul, 0.).r;
      vec3 base = orto(p); float lum = dot(base, vec3(.3, .59, .11));
      vec3 cruda = base;
      vec2 jit = (vec2(vn(p * 2.7), vn(p * 2.7 + 31.)) - .5) * .9; int cl = claseEn(p + jit * step(abs(dv), 9.)); if (cl > 14) cl = 0;
      if (uCapa < .5) { if (cl > 4 && cl != 13) cl = 1; } else if (cl > 0 && cl < 4 && dv < .05) cl = 5;
      if (cl != 6 && cl != 9) base = mix(base, vec3(lum) * vec3(1.03, 1., .95), smoothstep(1.45, 2.1, cruda.r / max(cruda.g, .01)) * .92); // toldos y carros rojos que quedaron en la foto
      // la foto aérea tiñe de rosado o verde los pisos duros: se le baja el color; el adoquín de arcilla queda pardo
      if (cl > 0 && cl < 9 || cl > 12) { float w6 = cl == 6 ? 1. : 0.; base = mix(mix(vec3(lum) * vec3(1.03, 1., .95), base, .38), mix(vec3(.205, .108, .074), vec3(.185, .128, .098), step(-296., p.x) * step(p.x, -222.) * step(-332., p.y) * step(p.y, -290.)) * clamp(.45 + lum * 1.9, .55, 1.5), w6 * .82);
}
      // plazoleta y andén oriental: piso real del ortofoto
      if (lote > .004) { base = mix(base, pow(texture2D(uLote, ul).rgb, vec3(1.25)) * vec3(.70, .68, .67), lote); if (lote > .5) { cl = 5; if (p.y < -289.6 && p.x > -212.) { // piedra en hiladas: cada bloque toma el color de la foto en su centro
          vec2 M3 = vec2(.42, .21), b = p / M3; float fl = floor(b.y); b.x += .5 * mod(fl, 2.) + .3 * h11(fl + 4.); vec2 id = vec2(floor(b.x), fl), f = fract(b), fw = fwidth(p) / M3; vec2 ce = p + (.5 - f) * M3; float kf = 1. - smoothstep(.35, 1.1, max(fw.x, fw.y)), r1 = h21(id + 8.3); vec3 c = pow(textureLod(uLote, (ce - LOTE.xy) / LOTE.zw, 0.).rgb, vec3(1.25)) * vec3(.70, .68, .67); float lc = dot(c, vec3(.3, .59, .11)); c = max(vec3(.02), lc + (c - lc) * 1.7); c *= .72 + .5 * r1; vec2 e2 = min(f, 1. - f) * M3; c = mix(c, c * .5, 1. - smoothstep(.004, .012, min(e2.x, e2.y))); base = mix(base, c, kf * lote) * .82; pat = 1.; } } }
      // patio y rampa del hotel: piedra china en bloques de varios pardos, como en las fotos
      if (uCapa > .5 && lote < .5 && cl != 12 && p.x > -316. && p.x < -198.6 && (p.x > -266. ? p.y < -289.75 + .083 * (p.x + 250.) && p.y > -322. : p.y < -292.4 + .1156 * (p.x + 265.) && p.y > (p.x < -300. ? -308. : -322.)) && (p.x < -222. || p.y > -301.)) { cl = 6; pat = 1.; vec2 a = vec2(p.x * .982 - p.y * .19, p.x * .19 + p.y * .982), M2 = vec2(.31, .205), b = a / M2; float fl = floor(b.y); b.x += .5 * mod(fl, 2.) + .25 * h11(fl + 2.); vec2 id = vec2(floor(b.x), fl), f = fract(b), fw = fwidth(a) / M2; float r1 = h21(id + 5.1), r2 = h21(id * 1.7 + 40.), kf = 1. - smoothstep(.35, 1.1, max(fw.x, fw.y)); vec3 c = r1 < .42 ? vec3(.205, .150, .118) : r1 < .66 ? vec3(.245, .160, .125) : r1 < .84 ? vec3(.165, .138, .122) : vec3(.275, .225, .175); c *= .82 + .36 * r2; vec2 e = min(f, 1. - f) * M2; float jt = 1. - smoothstep(.005, .013 + fw.y * .1, min(e.x, e.y)); c = mix(vec3(.212, .158, .126), mix(c, c * .42, jt), kf); base = c * (.80 + .4 * fbm(p * .45)) * (.9 + .22 * vn(p * 19.) * kf); base = mix(base, vec3(.09, .08, .072), .55 * smoothstep(.60, .78, fbm(p * .31 + 7.))); }
      // andén de la 127 frente al hotel: paños de ladrillo, franja táctil, cinta de concreto, losa gris y accesos en adoquín (ortofoto + fotos)
      { float da = -277.25 + .1054 * (p.x + 185.) - p.y; bool an = uCapa > .5 && uCapa < 1.5 && p.x > -324.6 && p.x < -176. && da < 14. && cl != 12 && (p.x > -198.6 ? p.y > -289.6 : p.x > -266. ? p.y > -289.75 + .083 * (p.x + 250.) : p.y > -292.4 + .1156 * (p.x + 265.));
        if (an) { cl = 13; pat = 1.; vec2 fp = fwidth(p); float fw = max(fp.x, fp.y), mu = fbm(p * .9), mf = vn(p * 23.);
          float ab = 3.2 * pow(max(0., 1. - da / 2.9), 2.), a1 = min(p.x - (-263.9 - ab), (-251.4 + ab) - p.x), a2 = min(p.x - (-321.2 - ab), (-311.9 + ab) - p.x), ac = max(a1, a2);
          bool par = p.x > -292.6 && p.x < -276.2; float bx = p.x > -258. ? abs(mod(p.x + 244.3 + 4.985, 9.97) - 4.985) : abs(mod(p.x + 271.8 + 4.95, 9.9) - 4.95);
          float tipo = da < 1.72 ? 1. : da < 2.12 ? 2. : 0.; // 0 ladrillo, 1 losa, 2 concreto, 3 táctil, 4 adoquín
          if (p.x > -186.5) tipo = 0.; if (bx < .34) tipo = 2.; if (da > 2.95 && da < 3.35 && p.x < -186.5) tipo = 3.;
          if (par) tipo = da > .22 && da < .8 || da > 3.2 && da < 3.6 || p.x > -280.2 && p.x < -279.8 && da > .8 && da < 3.2 ? 3. : 1.;
          if (ac > 0.) tipo = 4.; else if (ac > -.16) tipo = 2.;
          vec3 c; vec2 f, id, S2; float kf, jt = 0.; vec2 q = vec2(p.x * .9945 - p.y * -.1048, da);
          if (tipo < .5) { S2 = vec2(.105, .21); vec2 b = q / S2; id.x = floor(b.x); b.y += .5 * mod(id.x, 2.); id.y = floor(b.y); f = fract(b); float r1 = h21(id + 3.7), r2 = h21(id * 1.3 + 71.); c = mix(vec3(.30, .118, .082), vec3(.40, .185, .135), r1); if (r2 > .86) c = vec3(.235, .115, .092); if (r2 < .07) c = vec3(.40, .24, .19); kf = 1. - smoothstep(.03, .10, fw); c = mix(vec3(.345, .152, .110), c, kf); jt = .0045; }
          else if (tipo < 1.5) { S2 = vec2(par ? .6 : .4); vec2 b = q / S2; id = floor(b); f = fract(b); kf = 1. - smoothstep(.10, .32, fw); c = vec3(.262, .264, .258) * mix(1., .86 + .28 * h21(id + 9.), kf); jt = .006; }
          else if (tipo < 2.5) { S2 = vec2(1.2, 40.); vec2 b = q / S2; id = floor(b); f = fract(b); kf = 1. - smoothstep(.1, .4, fw); c = vec3(.325, .315, .285) * (.92 + .14 * h21(id)); jt = .006; }
          else if (tipo < 3.5) { S2 = vec2(.4); vec2 b = q / S2; id = floor(b); f = fract(b); kf = 1. - smoothstep(.1, .32, fw); c = vec3(.40, .285, .125) * (.86 + .26 * h21(id + 2.)); float rb = sin((da < .8 || par && p.x > -280.2 && p.x < -279.8 ? q.x : q.y) * 6.2832 / .1 + 1.2); c *= mix(1., .87 + .16 * smoothstep(-.3, .4, rb), 1. - smoothstep(.012, .04, fw)); jt = .005; }
          else { S2 = vec2(.105, .21); vec2 b = vec2(q.y, q.x) / S2; id.x = floor(b.x); b.y += .5 * mod(id.x, 2.); id.y = floor(b.y); f = fract(b); kf = 1. - smoothstep(.03, .10, fw); c = mix(vec3(.178, .174, .166), mix(vec3(.145, .142, .137), vec3(.222, .216, .204), h21(id + 1.9)), kf); jt = .0045; }
          vec2 e3 = min(f, 1. - f) * S2; c = mix(c, c * .46, kf * (1. - smoothstep(jt * .5, jt + fw * .7, min(e3.x, e3.y))));
          vec2 tp = p - vec2(-278.6, -289.9); float ta = length(tp); if (ta < .37) c = vec3(.15, .148, .143) * (ta > .33 ? .5 : .85 + .3 * step(0., sin(tp.x * 90.) * sin(tp.y * 90.)));
          c *= (.74 + .46 * mu) * (.9 + .2 * mf); c = mix(c, c * vec3(.55, .54, .52), .7 * smoothstep(.62, .80, fbm(p * .55 + 21.))); base = c * 1.02; } }
      vec4 M = MATS[cl]; 
      if (uCapa > .5 && cl != 12 && cd < 13.) { // separador de la 127
        if (cd > 4.24 + .22 * (vn(p * 2.3) - .5)) { pasto = 1.; pat = 0.; cl = 9; float g1 = fbm(p * .33 + 5.), g2 = vn(p * 3.1); vec3 g = mix(vec3(.088, .118, .034), vec3(.165, .160, .066), smoothstep(.38, .72, g1 + (g2 - .5) * .25)); g = mix(g, vec3(.15, .115, .078), .7 * smoothstep(.70, .82, fbm(p * .5 + 33.))); base = g * (.78 + .4 * g2); }
        else { cl = 13; pat = 1.; float a = p.x / .985, fw = max(fwidth(p.x), fwidth(p.y)), jt = 0., m1 = fbm(vec2(a * .6, cds * .9)), m2 = fbm(vec2(a * 2.3, cds * .35) + 11.), fi = vn(p * 17.); vec3 c;
          float lin = 1. - smoothstep(.05, .30, fw);
          if (cd > 1.9) { float sl = floor(a / 2.4 + (cds > 0. ? .37 : 0.)), fj = fract(a / 2.4 + (cds > 0. ? .37 : 0.)) * 2.4, r = h21(vec2(sl, cd > 3.02 ? 1. : 2.) + step(0., cds) * 7.); c = vec3(.142, .134, .122) * (.74 + .46 * r); c *= .52 + .85 * m2; c = mix(c, vec3(.060, .056, .048), .55 * smoothstep(.52, .74, fbm(vec2(a * 3.4, cd * .5) + 50.))); c = mix(c, vec3(.075, .072, .066), .75 * smoothstep(2.6, 1.9, cd + .5 * m1)); c = mix(c, vec3(.28, .27, .25), .35 * smoothstep(3.7, 4.1, cd)); jt = max(1. - smoothstep(.012, .03 + fw, min(fj, 2.4 - fj)), 1. - smoothstep(.012, .03 + fw, abs(cd - 3.02))); }
          else { float fj = fract(a / 4.8) * 4.8; c = mix(vec3(.315, .285, .235), vec3(.215, .198, .168), smoothstep(.3, .7, m1)); c *= .8 + .4 * m2; jt = 1. - smoothstep(.012, .03 + fw, min(fj, 4.8 - fj)); c = mix(c, vec3(.075, .078, .055), .85 * smoothstep(.45, 0., cd - .86 - .5 * m2)); }
          c = mix(c, c * .35, jt * .85 * lin); c *= .86 + .28 * fi;
          float hi = smoothstep(.50, .66, fbm(vec2(a * .31, 3.) + step(0., cds) * 9.)) * smoothstep(.34, .10, abs(cd - 1.86) + .25 * (vn(p * 6.) - .5)); hi = max(hi, .8 * jt * step(1.9, cd) * smoothstep(.55, .7, vn(p * 1.9 + 4.))); c = mix(c, vec3(.055, .10, .024) * (.6 + .9 * vn(p * 13.)), hi); // maleza en las juntas
          agua = 1. - smoothstep(-.05, .04, cd - .70 - .34 * (vn(vec2(a * .42, 1.)) - .45) - .10 * (vn(p * 3.3) - .5)); if (cd > .86) agua *= .75; base = mix(c, vec3(.022, .027, .022), agua); } }
      float verde = pasto > .5 ? 1. : pat > .5 ? 0. : smoothstep(.012, .05, cruda.g - max(cruda.r * .98, cruda.b)); if (cl == 9 && verde < .15 && lum > .1) M = MATS[10]; if (cl == 0 || cl == 12) M = verde > .4 ? MATS[9] : M;
      if (cl == 10 && verde > .55) M = MATS[9];
      if (cl == 7 && h21(floor((p + 17.) / 74.)) > .3) M.xy = vec2(1., 2.45); // la mayoría de andenes son de losa lisa
      bool pieza = M.x > .5 && M.x < 4.5; vec2 q = pieza ? vec2(dot(p, uPhi), dot(p, vec2(-uPhi.y, uPhi.x))) : p;
      float cerca = 1. - smoothstep(14., 75., dist); if (M.x > 2.5 && M.x < 3.5) cerca *= 1. - .75 * smoothstep(5., 22., dist); cerca *= 1. - .72 * pat; gN = vec3(0., 1., 0.); float hd = .5; gRug = M.w; vec3 dt = vec3(.21); vec2 nn = vec2(0.);
      if (cerca > .003) {
        vec2 s = q / M.y; dt = texture(uDetC, vec3(s, M.x)).rgb; vec3 n3 = texture(uDetN, vec3(s, M.x)).rgb; nn = n3.rg * 2. - 1.; hd = n3.b;
        if (!pieza && uCalidad > .5) { vec2 s2 = mat2(.8, .6, -.6, .8) * p / (M.y * 1.73) + 5.3; float k = smoothstep(.35, .65, vn(p * .35)); dt = mix(dt, texture(uDetC, vec3(s2, M.x)).rgb, k); vec3 m3 = texture(uDetN, vec3(s2, M.x)).rgb; nn = mix(nn, m3.rg * 2. - 1., k); hd = mix(hd, m3.b, k); }
        if (pieza) nn = vec2(dot(nn, vec2(uPhi.x, uPhi.y)), dot(nn, vec2(uPhi.y, -uPhi.x)));
      }
      vec3 raz = dt / .21; raz = mix(vec3(1.), raz, cerca * (cl == 9 ? .95 : .8)); base = mix(base, base * raz, 1.);
      // parches, grietas y mugre fina que la foto aérea no alcanza a mostrar
      float mug = fbm(p * 1.3); base *= mix(1., .82 + .36 * mug, cerca * .8);
      // huecos de la calle
      float hueco = 0.; if (uCapa < .5 && uHuecos > 0. && cl != 4) { vec2 c = floor(p / 11.), f = p / 11. - c; vec2 r = h22(c + 4.7); if (r.x * r.y > 1. - uHuecos * .75 && dist < 90.) { vec2 d = (f - (.25 + .5 * h22(c + 1.1))) * 11.; float a = atan(d.y, d.x), R = .28 + .75 * h21(c) + .22 * vn(vec2(a * 1.6, c.x)) + .1 * vn(vec2(a * 5., c.y)); float l = length(d) + (vn(p * 7.) - .5) * .14; hueco = smoothstep(R + .05, R - .06, l); float bord = smoothstep(R + .28, R, l) * (1. - hueco); base *= 1. - .3 * bord; if (l < R + .06) nn += normalize(d + 1e-4) * smoothstep(R - .2, R, l) * -.9; } }
      base = mix(base, vec3(.07, .06, .05) * raz, hueco * .8); if (cl == 4 && uCapa < .5) hueco = smoothstep(.62, .7, fbm(p * .5)) * .6;
      // borde del andén, siempre más sucio
      float jun = smoothstep(.55, .0, abs(dv)); base *= 1. - .32 * jun * (.5 + .5 * vn(p * 3.));
      float moj = uMojado * mix(1., .55, smoothstep(.6, 1., M.w) * step(8.5, float(cl)) * step(float(cl), 9.5));
      gCharco = charco(p, hd, M.z, dv); gCharco = max(gCharco, smoothstep(.3, .7, hueco) * uMojado);
      if (cd < 13.) gCharco *= cd > 1.9 && uCapa > 2.5 ? 0. : uMojado; gCharco = max(gCharco, agua);
      base *= mix(1., cl == 9 ? .74 : .56, moj); base = mix(base, base * vec3(.62, .6, .56), gCharco);
      gRug = mix(M.w, cl == 9 ? .7 : .38 + .3 * (1. - hd), moj); gRug = mix(gRug, .045, gCharco); gAO = mix(1., .62 + .5 * hd, cerca * (1. - gCharco));
      diffuseColor.rgb = base;`,
    rugosidad: 'roughnessFactor = gRug;',
    normal: `{ vec3 nw = inverseTransformDirection(normal, viewMatrix); vec2 dn = nn * cerca * (1. - gCharco) * (cl == 9 ? .8 : .62);
      if (gCharco > .02 && dist < 24.) { vec2 rp = vec2(0.); for (int i = 0; i < 2; i++) { vec2 g = p * (i == 0 ? 3.1 : 4.7) + float(i) * 3.7, c = floor(g), f = fract(g) - .5; vec2 h = h22(c + float(i) * 17.); float t = fract(uT * (.9 + h.x * .5) + h.y); vec2 d = f - (h - .5) * .4; float l = length(d); rp += d / (l + 1e-3) * sin((l - t * .5) * 44.) * smoothstep(.07, .0, abs(l - t * .5)) * (1. - t); } dn += rp * .30 * uLluvia * gCharco * smoothstep(24., 7., dist); }
      nw = normalize(nw + vec3(dn.x, 0., -dn.y)); normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); }`,
    final: 'gl_FragColor.a = 1. - clamp(max(gCharco, uMojado * (cl == 9 ? .06 : .52) * smoothstep(.95, .35, gRug)), 0., .98) * .9;',
  });
}

export function crearSuelo(tabla, escena, meta) {
  suelo.A0 = meta.A0; const h = tabla('ter')[0]; ter = Float32Array.from(h, v => v / 50); sdf = tabla('sdf')[0]; cls = tabla('cls')[0]; alt = tabla('alt')[0]; nAlt = Math.round(Math.sqrt(alt.length));
  U.uTer.value = datos(ter, NT, NT, THREE.RedFormat, THREE.FloatType); U.uSdf.value = datos(sdf, 2048, 2048);
  const t = new THREE.DataTexture(cls, 2048, 2048, THREE.RedIntegerFormat, THREE.UnsignedByteType); t.internalFormat = 'R8UI'; t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; U.uCls.value = t;
  const c = tabla('cie'), v = new Uint8Array(512 * 512 * 4); for (let i = 0; i < 512 * 512; i++) { v[i * 4] = c[0][i]; v[i * 4 + 1] = c[1][i]; v[i * 4 + 2] = c[2][i]; v[i * 4 + 3] = 255; } U.uCie.value = datos(v, 512, 512, THREE.RGBAFormat);
  // dirección dominante de las calles, para orientar losas y adoquines
  const bx = tabla('bov'), hist = new Float32Array(90); for (let i = 1; i < bx.n; i++) { const dx = bx[0][i] - bx[0][i - 1], dz = bx[1][i] - bx[1][i - 1], l = Math.hypot(dx, dz); if (l < 400) hist[(Math.atan2(dz, dx) * 180 / Math.PI + 360) % 90 | 0] += l; }
  let b = 0; hist.forEach((q, i) => { if (q > hist[b]) b = i; }); U.uPhi.value.set(Math.cos((b + .5) * Math.PI / 180), Math.sin((b + .5) * Math.PI / 180)); suelo.phi = (b + .5) * Math.PI / 180;
  const M1 = materialSuelo(1), M0 = materialSuelo(0), grupo = new THREE.Group();
  const loza = (x0, z0, lado, n, bajo) => {
    const pos = new Float32Array((n + 1) ** 2 * 3), nor = new Float32Array(pos.length), ix = new Uint32Array(n * n * 6), p = lado / n; let k = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + i * p, z = z0 + j * p, y = terBi(x, z), e = 3; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; const a = terBi(x + e, z) - terBi(x - e, z), c2 = terBi(x, z + e) - terBi(x, z - e), l = Math.hypot(a, 2 * e, c2); nor[k] = -a / l; nor[k + 1] = 2 * e / l; nor[k + 2] = -c2 / l; k += 3; }
    k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c2 = a + n + 1; ix[k++] = a; ix[k++] = c2; ix[k++] = a + 1; ix[k++] = a + 1; ix[k++] = c2; ix[k++] = c2 + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    for (const [m, y] of bajo ? [[M1, 0], [M0, -.14]] : [[M1, 0]]) { const o = new THREE.Mesh(g, m); o.position.y = y; o.receiveShadow = true; o.renderOrder = 2; grupo.add(o); }
  };
  const B = 1232 / 8; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) loza(-616 + i * B, -616 + j * B, B, 44, true); // núcleo a 3,5 m
  const R = (x0, z0, w, d) => { for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) loza(x0 + i * 140, z0 + j * 140, 140, 16, false); };
  R(-896, -896, 2, 13); R(616, -896, 2, 13); for (let i = 0; i < 9; i++) { const w = 1232 / 9; loza(-616 + i * w, -896, w, 14, false); loza(-616 + i * w, 616, w, 14, false); loza(-616 + i * w, -896 + 280 - w, w, 14, false); loza(-616 + i * w, 616 + 280 - w, w, 14, false); }
  { // superficie de la rampa
    const pos = [], nor = [], ix = [], N = 98, K = 8, X = [...Array(N + 1)].map((_, i) => RX[0] + (RX[1] - RX[0]) * i / N).concat([-290.55, -279.05]).sort((a, b) => a - b), h = (x, z) => llano(x, z) - rampa.hondo(x); for (const x of X) for (let k = 0; k <= K; k++) { const a = rampa.norte(x), z = a + (rampa.sur(x) - a) * k / K; pos.push(x, h(x, z), z); const e = .4, dx = (h(x + e, z) - h(x - e, z)) / (2 * e), dz = (h(x, z + e) - h(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz); nor.push(-dx / l, 1 / l, -dz / l); }
    for (let i = 0; i < X.length - 1; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); const o = new THREE.Mesh(g, materialSuelo(2)); o.receiveShadow = true; o.renderOrder = 2; grupo.add(o); }
  { // canal de la 127: sección barrida sobre el eje
    const M3 = materialSuelo(3), V = [...CORTES].reverse().map(d => [-d, 1]).concat(CORTES.slice(1).map(d => [d, 1])).map(q => q[0]), nd = V.map((d, i) => { const e = Math.abs(d), s = Math.sign(d), b = e === 1.901 || e === 4.101 ? .01 : -.01, u = Math.min(BORDE - .001, Math.max(0, e + b)); return -s * (hondura(u + .008) - hondura(Math.max(0, u - .008))) / (u + .008 - Math.max(0, u - .008)); }); // pendiente de y según d
    for (const [x0, x1] of TRAMOS) for (let xa = x0; xa < x1 - .01; xa += 70) { const xb = Math.min(x1, xa + 70), n = Math.max(2, Math.round((xb - xa) / 1.4)), pos = [], nor = [], ix = []; for (let i = 0; i <= n; i++) { const x = xa + (xb - xa) * i / n, zc = centro(x), k = coseno(x), p = -(centro(x + .5) - centro(x - .5)); V.forEach((d, j) => { const z = zc + d / k; pos.push(x, llano(x, z) - hondura(d), z); const g = nd[j], ux = p * k, uz = k, l = Math.hypot(g, 1); nor.push(-g * ux / l, 1 / l, -g * uz / l); }); }
      const m = V.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; ix.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); const o = new THREE.Mesh(g, M3); o.receiveShadow = true; o.renderOrder = 2; grupo.add(o); } }
  escena.add(grupo); crearSardinel(tabla, escena); return grupo;
}

function crearSardinel(tabla, escena) {
  const v = tabla('bov'), n = tabla('bon')[0], pos = [], nor = [], uv = [], ix = []; let o = 0;
  for (const c of n) {
    let s = 0;
    for (let i = 0; i < c - 1; i++) {
      const ax = v[0][o + i] / 32, az = v[1][o + i] / 32, bx = v[0][o + i + 1] / 32, bz = v[1][o + i + 1] / 32, L = Math.hypot(bx - ax, bz - az); if (L < .02) continue;
      if (Math.max(Math.abs(ax), Math.abs(az)) > 613.5 && Math.max(Math.abs(bx), Math.abs(bz)) > 613.5) continue; // corte del borde, no es sardinel
      let nx = -(bz - az) / L, nz = (bx - ax) / L; const mx = (ax + bx) / 2, mz = (az + bz) / 2; if (via(mx + nx * .5, mz + nz * .5) < via(mx - nx * .5, mz - nz * .5)) { nx = -nx; nz = -nz; } // hacia la calzada
      const w = .17, ya = terreno(ax, az), yb = terreno(bx, bz), k = pos.length / 3, u0 = s, u1 = s + L; s += L;
      // cara vertical, tapa y chaflán
      const P = [[ax + nx * .03, ya - .3, az + nz * .03], [bx + nx * .03, yb - .3, bz + nz * .03], [ax + nx * .012, ya + .005, az + nz * .012], [bx + nx * .012, yb + .005, bz + nz * .012], [ax - nx * .02, ya + .02, az - nz * .02], [bx - nx * .02, yb + .02, bz - nz * .02], [ax - nx * w, ya + .018, az - nz * w], [bx - nx * w, yb + .018, bz - nz * w], [ax - nx * (w + .02), ya - .03, az - nz * (w + .02)], [bx - nx * (w + .02), yb - .03, bz - nz * (w + .02)]];
      const N = [[nx, 0, nz], [nx, 0, nz], [nx * .9, .45, nz * .9], [nx * .9, .45, nz * .9], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0], [-nx, .3, -nz], [-nx, .3, -nz]];
      P.forEach((p, q) => { pos.push(...p); nor.push(...N[q]); uv.push(q % 2 ? u1 : u0, [0, .3, .33, .5, .55][q >> 1]); });
      for (let q = 0; q < 4; q++) { const a = k + q * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
    o += c;
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = parchar(new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide }), {
    clave: 'sardinel', vCab: 'varying vec2 vS;', vMundo: 'vS = uv;', fCab: 'varying vec2 vS;\nuniform sampler2DArray uDetC;',
    color: `float pz = floor(vS.x / .8), jn = smoothstep(.0, .025, abs(fract(vS.x / .8) - .5) * -1. + .5); vec3 dt = texture(uDetC, vec3(vW.xz / 1.7 + vW.y * .6, 1.)).rgb / .21; float r = h11(pz + floor(vW.x * .1));
      bool ho = vW.x > -324. && vW.x < -186. && abs(vW.z - (-277.25 + .1054 * (vW.x + 185.))) < 1.2; float pr = step(-276.2, vW.x) * step(vW.x, -267.4); float am = ho ? max(step(-292.6, vW.x) * step(vW.x, -276.2), pr) : step(.93, h11(floor(vS.x / 9.) + 3.1)); vec3 c = mix(vec3(.24, .235, .22), vec3(.34, .33, .31), r) * dt; c = mix(c, (ho && pr > .5 ? vec3(.42, .10, .10) : vec3(.55, .39, .06)) * (.5 + .5 * dt), am * (ho ? smoothstep(.12, .3, vn(vW.xz * 7.)) : smoothstep(.35, .6, vn(vW.xz * 5.))) * step(.05, vS.y));
      c *= mix(.45, 1., jn) * (.62 + .5 * fbm(vW.xz * 2.)) * mix(.55, 1., smoothstep(.12, .33, vS.y)); diffuseColor.rgb = c * mix(1., .6, uMojado);`,
    rugosidad: 'roughnessFactor = mix(.9, .42, uMojado);', normal: 'normal = normalize(vNormal);',
  });
  const o3 = new THREE.Mesh(g, m); o3.receiveShadow = true; escena.add(o3);
}
