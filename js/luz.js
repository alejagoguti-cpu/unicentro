// Trozos de sombreador comunes: ruido, cielo visible desde cada punto, humedad.
import * as THREE from 'three';

export const U = {
  uT: { value: 0 }, uMojado: { value: 1 }, uLluvia: { value: 1 }, uNoche: { value: .35 }, uCie: { value: null }, uTer: { value: null }, uSdf: { value: null }, uCls: { value: null }, uLote: { value: null }, uLoteA: { value: null },
  uOrto: { value: null }, uEnt: { value: null }, uDetC: { value: null }, uDetN: { value: null }, uPhi: { value: new THREE.Vector2(1, 0) }, uDes: { value: .14 }, uCalidad: { value: 2 }, uHuecos: { value: .5 }, uSomb: { value: null }, uSolM: { value: new THREE.Matrix4() }, uSolOn: { value: 0 },
};
export const HI = 614.4, HO = 864.4, G = n => (Number.isInteger(n) ? n + '.' : +n.toFixed(5) + '');

export const COMUN = /* glsl */`
precision highp sampler2DArray;
uniform float uT, uMojado, uLluvia, uNoche, uDes, uCalidad; uniform sampler2D uCie; uniform highp sampler2D uTer; uniform sampler2D uSdf; uniform highp sampler2D uSomb; uniform mat4 uSolM; uniform float uSolOn;
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p) * .5 + vn(p * 2.03 + 7.1) * .27 + vn(p * 4.1 + 3.7) * .15 + vn(p * 8.3 + 1.3) * .08; }
float terreno(vec2 p){ return texture2D(uTer, ((p + 904.) / 8. + .5) / 227.).r; }
// fracción de cielo que ve un punto a cierta altura del piso, más el rebote de los muros vecinos
vec3 cieloEn(vec3 w, vec3 n, float alto){
  vec2 q = (w.xz + n.xz * 1.6 + ${G(HO)}) / ${G(HO * 2)}; vec3 c = texture2D(uCie, q).rgb;
  float a = alto < 4.2 ? mix(c.r, c.g, clamp((alto - .4) / 3.8, 0., 1.)) : mix(c.g, c.b, clamp((alto - 4.2) / 5.8, 0., 1.));
  a = mix(a, 1., smoothstep(10., 24., alto)); vec2 b = abs(q - .5); a = mix(a, 1., smoothstep(.49, .5, max(b.x, b.y)));
  return mix(vec3(.30, .285, .27), vec3(1.), a * a * .35 + a * .65);
}
// sol más allá del mapa de sombras cercano: altura de sombra precalculada para todo el barrio
float solLejos(vec3 w, vec3 n){
  if (uSolOn < .5) return 1.; vec4 q = uSolM * vec4(w, 1.); float f = smoothstep(.88, .98, max(abs(q.x), abs(q.y))); if (f <= 0.) return 1.;
  vec2 p = (w.xz + n.xz * 2.6 + ${G(HO)}) / ${G(HO * 2)}; float h = texture2D(uSomb, p).r; return mix(1., 1. - smoothstep(-.6, 1.8, h - w.y), f);
}
`;

// aplica cambios a un material estándar conservando niebla, luces y entorno de three
export function parchar(m, { vCab = '', vPos = '', vMundo = '', fCab = '', color = '', rugosidad = '', normal = '', emision = '', ao = '', final = '', uni = {}, clave = '' }) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${vPos ? '\nuniform float uT;' : ''}\n${vCab}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vPos}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 w_ = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n w_ = instanceMatrix * w_;\n#endif\n vW = (modelMatrix * w_).xyz; }\n${vMundo}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${COMUN}\n${fCab}\nfloat gAlto; float gAO = 1.;`)
      .replace('#include <map_fragment>', `gAlto = vW.y - terreno(vW.xz);\n#include <map_fragment>\n${color}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rugosidad}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emision}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n{ vec3 nm_ = inverseTransformDirection(normal, viewMatrix); vec3 cv = cieloEn(vW, nm_, gAlto) * gAO; ${ao} reflectedLight.indirectDiffuse *= cv; reflectedLight.indirectSpecular *= cv * cv.g; float sl_ = solLejos(vW, nm_); reflectedLight.directDiffuse *= sl_; reflectedLight.directSpecular *= sl_; }`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${final}`);
  };
  m.customProgramCacheKey = () => clave || m.uuid; return m;
}
// objetos corrientes (carros, postes, gente): sólo reciben el cielo visible y se mojan
export const mojable = (m, k = .55) => parchar(m, {
  clave: 'moj' + k + (m.map ? 'm' : '') + (m.normalMap ? 'n' : '') + (m.transparent ? 't' : '') + (m.alphaTest ? 'a' : '') + (m.isMeshPhysicalMaterial ? 'p' : ''),
  rugosidad: `{ float arriba = smoothstep(.1, .8, inverseTransformDirection(normalize(vNormal), viewMatrix).y); roughnessFactor = mix(roughnessFactor, min(roughnessFactor, .22 + .5 * vn(vW.xz * 6.)), uMojado * ${k.toFixed(2)} * (.35 + arriba)); diffuseColor.rgb *= mix(1., .78, uMojado * ${k.toFixed(2)}); }`,
});
