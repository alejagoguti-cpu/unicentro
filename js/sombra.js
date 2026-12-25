// Sombra del sol para todo el barrio: por cada punto, hasta qué altura llega la sombra de lo que tiene hacia el sol.
import * as THREE from 'three';
import { U, HO, G } from './luz.js';
import { suelo } from './suelo.js';

export class SombraLejana {
  constructor(r, bosque) {
    this.r = r; const { alt, n } = suelo.alturas(), h = new Uint8Array(alt), k = n / (HO * 2); // las copas de los árboles también dan sombra
    for (let i = 0; i < bosque.x.length; i++) { const H = bosque.h[i]; if (H < 3) continue; const x = (bosque.x[i] + HO) * k, z = (bosque.z[i] + HO) * k, R = Math.max(.8, H * .24 * k), v = Math.min(255, H * .85 / .4); for (let b = Math.ceil(z - R); b <= z + R; b++) for (let a = Math.ceil(x - R); a <= x + R; a++) if (a >= 0 && b >= 0 && a < n && b < n && (a - x) ** 2 + (b - z) ** 2 < R * R) { const o = b * n + a; if (h[o] < v) h[o] = v; } }
    const t = new THREE.DataTexture(h, n, n, THREE.RedFormat, THREE.UnsignedByteType); t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); U.uSomb.value = this.rt.texture;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tA: { value: t }, uTer: U.uTer, d: { value: new THREE.Vector2(1, 0) }, tn: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 v; uniform sampler2D tA; uniform highp sampler2D uTer; uniform vec2 d; uniform float tn; float H(vec2 p){ vec2 q = (p + ${G(HO)}) / ${G(HO * 2)}; float a = texture2D(tA, q).r * 102.; return texture2D(uTer, ((p + 904.) / 8. + .5) / 227.).r + a; }
        void main(){ vec2 p = v * ${G(HO * 2)} - ${G(HO)}; float h = -50., t = 2.4; for (int i = 0; i < 110; i++) { vec2 q = p + d * t; if (max(abs(q.x), abs(q.y)) > ${G(HO)}) break; h = max(h, H(q) - t * tn); t += 1.5 + t * .012; if (t * tn > 95.) break; } gl_FragColor = vec4(h, 0., 0., 1.); }` });
    this.e = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.e.add(q); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  poner(dir) { const l = Math.hypot(dir.x, dir.z) || 1e-4, u = this.m.uniforms; u.d.value.set(dir.x / l, dir.z / l); u.tn.value = Math.max(.02, dir.y / l); const a = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt); this.r.render(this.e, this.c); this.r.setRenderTarget(a); }
}
