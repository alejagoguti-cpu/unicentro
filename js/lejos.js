// Lo que se ve al fondo: los cerros orientales con su relieve y su foto aérea, y los edificios altos del resto de la ciudad.
import * as THREE from 'three';
import * as D from './datos.js';
import { U, COMUN } from './luz.js';

export async function recursosLejos(B) { const [i, t, c] = await Promise.all([D.json(B + 'lejos.json'), D.caja(B + 'l.png'), D.imagen(B + 'cerros.webp')]); return { i, t, c }; }

// La distancia se comprime sobre el mismo rayo de la cámara: no cambia el dibujo y ahorra profundidad.
const APRETAR = `vec3 q_ = w - cameraPosition; float d_ = length(q_); vDist = d_; float e_ = d_ < 1100. ? d_ : 1100. + (d_ - 1100.) * .16; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + q_ * (e_ / max(d_, 1e-3)), 1.);`;
const AIRE = `uniform vec3 niebla; uniform float k; uniform vec3 uSol;
  // bruma de altiplano: con lluvia los cerros se pierden entre nubes bajas; escampado se ven azules
  vec3 aire(vec3 c, vec3 w, float d){ float b = mix(.00052, .000062, k), f = 1. - exp(-max(d - 500., 0.) * b); vec2 q = w.xz * .00042 + vec2(uT * .004, 0.);
    float nub = smoothstep(.42, .72, fbm(q + w.y * .0011) + (w.y - 260.) * .0006) * smoothstep(90., 260., w.y + 90. * vn(q * 3.)) * (1. - k * .86); vec3 az = mix(niebla, vec3(.43, .55, .72) * (1. + .15 * k), .22 + .45 * k * (1. - f)); return mix(c, mix(az, niebla * 1.06, nub), clamp(max(f, nub * .94), 0., 1.)); }`;

export class Lejos {
  constructor(escena, { i, t, c }, cielo) {
    const u = this.u = { ...U, niebla: cielo.u.niebla, k: cielo.u.k, uSol: { value: cielo.dir }, uFoto: { value: D.textura(c, { repetir: false }) } }; u.uFoto.value.wrapS = THREE.RepeatWrapping;
    // cerros
    const { NA, NR, R0, R1 } = i, H = t('cer'), P = new Float32Array((NA + 1) * NR * 3), Q = new Float32Array((NA + 1) * NR * 2), I = new Uint32Array(NA * (NR - 1) * 6); let n = 0;
    for (let a = 0; a <= NA; a++) for (let j = 0; j < NR; j++) { const r = R0 * (R1 / R0) ** (j / (NR - 1)), g = a / NA * Math.PI * 2, o = a * NR + j; let h = H[j][a] / 8; if (h > 4000) h = 0; P[o * 3] = Math.sin(g) * r; P[o * 3 + 1] = h; P[o * 3 + 2] = -Math.cos(g) * r; Q[o * 2] = a / NA; Q[o * 2 + 1] = j / (NR - 1); if (a < NA && j < NR - 1) { I[n++] = o; I[n++] = o + NR; I[n++] = o + 1; I[n++] = o + 1; I[n++] = o + NR; I[n++] = o + NR + 1; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Q, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals();
    const cab = `${COMUN}\nvarying vec3 vW, vN; varying vec2 vU; varying float vDist;\n${AIRE}`;
    this.cerros = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, toneMapped: false, vertexShader: `varying vec3 vW, vN; varying vec2 vU; varying float vDist; void main(){ vec3 w = position; vN = normal; vU = uv; ${APRETAR} }`,
      fragmentShader: `${cab} uniform sampler2D uFoto; void main(){ vec3 b = texture2D(uFoto, vec2(fract(vU.x), 1. - vU.y)).rgb; vec3 n = normalize(vN); float monte = smoothstep(18., 70., vW.y); float g1 = fbm(vW.xz * .021), g2 = vn(vW.xz * .11 + vW.y * .07); b *= mix(1., .55 + .55 * g1 + .4 * g2, monte); float s = max(dot(n, uSol), 0.);
        b = mix(b * .62, mix(b, vec3(.055, .085, .045) * (.5 + 1.1 * g1), .55), monte); b *= mix(vec3(1.), vec3(.56, .66, .74), monte); vec3 c = b * (mix(vec3(.62, .66, .70), vec3(.50, .60, .78), k) * (.65 + .35 * n.y) + vec3(1.35, 1.22, 1.0) * s * k * mix(1., .75 + .5 * g2, monte)); c *= mix(1., .55, monte * (1. - k) * .6); gl_FragColor = vec4(aire(c, vW, vDist), 1.); }` }));
    this.cerros.frustumCulled = false; this.cerros.renderOrder = 45; escena.add(this.cerros);
    // edificios altos fuera del barrio
    const T = t('tor'), N = t.n?.('tor') ?? T.n ?? T[0].length, b = new THREE.BoxGeometry(1, 1, 1); b.translate(0, .5, 0); const ig = new THREE.InstancedBufferGeometry(); ig.index = b.index; ig.attributes.position = b.attributes.position; ig.attributes.normal = b.attributes.normal; const p1 = new Float32Array(N * 4), p2 = new Float32Array(N * 4);
    for (let q = 0; q < N; q++) { p1.set([T[0][q] / 4, T[6][q] / 50, T[1][q] / 4, T[4][q] / 9000], q * 4); p2.set([T[2][q] / 50, T[5][q] * 2.75 + 1.2, T[3][q] / 50, (q * 7919 % 1000) / 1000], q * 4); }
    ig.setAttribute('p1', new THREE.InstancedBufferAttribute(p1, 4)); ig.setAttribute('p2', new THREE.InstancedBufferAttribute(p2, 4)); ig.instanceCount = N;
    this.torres = new THREE.Mesh(ig, new THREE.ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader: `attribute vec4 p1, p2; varying vec3 vW, vN; varying vec2 vU; varying float vDist, vS, vH; void main(){ float c = cos(p1.w), s = sin(p1.w); vec3 l = position * p2.xyz; vS = p2.w; vH = p2.y; vU = vec2(abs(normal.x) > .5 ? l.z : l.x, l.y); vec3 w = vec3(p1.x + c * l.x + s * l.z, p1.y - 1. + l.y, p1.z - s * l.x + c * l.z); vN = vec3(c * normal.x + s * normal.z, normal.y, -s * normal.x + c * normal.z); ${APRETAR} }`,
      fragmentShader: `${cab} varying float vS, vH; void main(){ vec3 n = normalize(vN); float r = vS, r2 = fract(vS * 37.3), r3 = fract(vS * 91.7); vec3 m = r < .46 ? mix(vec3(.30, .165, .115), vec3(.38, .22, .15), r2) : r < .74 ? mix(vec3(.46, .44, .40), vec3(.60, .58, .54), r2) : r < .9 ? vec3(.27, .27, .26) + .1 * r2 : vec3(.10, .14, .17);
        float an = 2.6 + r2 * 1.6; vec2 q = vec2(vU.x / an + .5, vU.y / 2.75), f = fract(q), id = floor(q); float w_ = max(fwidth(q.x), fwidth(q.y)), det = 1. - smoothstep(.35, 1.1, w_); vec2 a = r3 < .4 ? vec2(.06, .38) : vec2(.2, .3); float bx = smoothstep(a.x - w_, a.x + w_, f.x) * smoothstep(1. - a.x + w_, 1. - a.x - w_, f.x), by = smoothstep(a.y - w_, a.y + w_, f.y) * smoothstep(.92 + w_, .92 - w_, f.y), v = bx * by * step(abs(n.y), .5); float mv = (1. - 2. * a.x) * (.92 - a.y) * step(abs(n.y), .5); v = mix(mv, v, det);
        float on = step(.80, h21(id + floor(vS * 997.))); vec3 luz = mix(vec3(.62, .66, .70), vec3(.66, .74, .9), k) * (.6 + .4 * n.y) + vec3(1.75, 1.6, 1.35) * max(dot(n, uSol), 0.) * k; m *= .82 + .3 * vn(vU * .13 + vS * 90.); if (n.y > .5) m = vec3(.25, .22, .2);
        vec3 c = m * luz * mix(1., .72, v) ; vec3 vid = mix(vec3(.05, .06, .07), niebla * .8, .45); c = mix(c, vid, v * .82); c += v * mix(.2, on, det) * vec3(1., .74, .44) * uNoche * 1.1; c *= .75 + .25 * smoothstep(0., 25., vU.y); gl_FragColor = vec4(aire(c, vW, vDist), 1.); }` }));
    this.torres.frustumCulled = false; this.torres.renderOrder = 44; escena.add(this.torres);
  }
}
