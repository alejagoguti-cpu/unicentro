// Acabado de imagen: oclusión ambiental, reflejos del piso mojado, resplandor, revelado fílmico y nitidez.
import * as THREE from 'three';

const V = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const mat = (f, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o });
const POS = /* glsl */`uniform highp sampler2D tD; uniform mat4 uPI; vec3 pos(vec2 q){ vec4 c = uPI * vec4(vec3(q, texture2D(tD, q).r) * 2. - 1., 1.); return c.xyz / c.w; }`;

export class Acabado {
  constructor(r, calidad) {
    this.r = r; this.cal = calidad; this.esc = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.esc.add(this.q);
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    this.A = rt({ depthBuffer: true, samples: calidad > 1 ? 4 : calidad > 0 ? 2 : 0 }); this.A.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.O = rt({ type: THREE.UnsignedByteType }); this.L = rt({ type: THREE.UnsignedByteType }); this.B = Array.from({ length: 5 }, () => rt()); this.S = Array.from({ length: 4 }, () => rt());
    const U = this.U = { tC: { value: this.A.texture }, tD: { value: this.A.depthTexture }, uPI: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() }, uCV: { value: new THREE.Matrix4() }, uV: { value: new THREE.Matrix4() }, uR: { value: new THREE.Vector2() }, uT: { value: 0 }, uLluvia: { value: 1 }, tO: { value: this.O.texture }, tB: { value: this.B[0].texture }, tB2: { value: this.B[1].texture }, uExp: { value: 2.25 }, uClaro: { value: 0 }, uAO: { value: calidad > 0 ? 1 : 0 }, uSSR: { value: calidad > 1 ? 1 : 0 }, uGolpe: { value: 0 }, uNF: { value: new THREE.Vector2(.1, 9000) } };
    this.ao = mat(/* glsl */`varying vec2 v; uniform vec2 uR; uniform mat4 uP; ${POS}
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
      void main(){ vec3 p = pos(v); if (p.z < -260.) { gl_FragColor = vec4(1.); return; } vec2 e = 1. / uR; vec3 l = pos(v - vec2(e.x, 0.)), r = pos(v + vec2(e.x, 0.)), d = pos(v - vec2(0., e.y)), u = pos(v + vec2(0., e.y));
        vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(d.z - p.z) < abs(u.z - p.z) ? p - d : u - p, n = normalize(cross(dx, dy)); float a0 = ign(gl_FragCoord.xy) * 6.283, s = 0., w = 0.;
        for (int i = 0; i < 14; i++) { float k = (float(i) + .5) / 14., R = .12 + 2.6 * k * k, a = a0 + float(i) * 2.4; vec2 o = vec2(cos(a), sin(a)) * R * uP[1][1] * .5 / -p.z; o.x *= uR.y / uR.x; float m = max(abs(o.x), abs(o.y)); if (m > .22) o *= .22 / m; vec3 q = pos(v + o) - p; float dd = dot(q, q); s += max(0., dot(q, n) - .012 - .0016 * -p.z) / (sqrt(dd) + .03) * smoothstep(3.4 + R, .4, sqrt(dd)); w += 1.; }
        gl_FragColor = vec4(vec3(pow(clamp(1. - 1.55 * s / w, 0., 1.), 1.25)), 1.); }`, { tD: U.tD, uPI: U.uPI, uP: U.uP, uR: U.uR });
    this.baja = mat(/* glsl */`varying vec2 v; uniform sampler2D t; uniform vec2 e; uniform float k; vec3 s(vec2 o){ return min(texture2D(t, v + o * e).rgb, vec3(24.)); }
      void main(){ vec3 c = s(vec2(0.)) * .125 + (s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1))) * .125 + (s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, -2)) + s(vec2(0, 2))) * .0625 + (s(vec2(-2, -2)) + s(vec2(2, -2)) + s(vec2(-2, 2)) + s(vec2(2, 2))) * .03125; gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, e: { value: new THREE.Vector2() }, k: { value: 0 } });
    this.sube = mat(/* glsl */`varying vec2 v; uniform sampler2D t, t0; uniform vec2 e; uniform float k; vec3 s(vec2 o){ return texture2D(t, v + o * e).rgb; }
      void main(){ vec3 c = (s(vec2(-1, 0)) + s(vec2(1, 0)) + s(vec2(0, -1)) + s(vec2(0, 1))) * .125 + (s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1))) * .0625 + s(vec2(0.)) * .25; gl_FragColor = vec4(mix(texture2D(t0, v).rgb, c, k), 1.); }`, { t: { value: null }, t0: { value: null }, e: { value: new THREE.Vector2() }, k: { value: .55 } });
    this.comp = mat(/* glsl */`varying vec2 v; uniform sampler2D tC, tO, tB, tB2; uniform vec2 uR; uniform mat4 uP, uCV, uV; uniform float uT, uExp, uClaro, uAO, uSSR, uLluvia, uGolpe; ${POS}
      float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      uniform vec2 uNF; float zl(vec2 q){ return uNF.x * uNF.y / (uNF.y - texture2D(tD, q).r * (uNF.y - uNF.x)); }
      float ao(){ vec2 e = 2. / uR; float z = zl(v), gx = (zl(v + vec2(e.x, 0.)) - zl(v - vec2(e.x, 0.))) * .5, gy = (zl(v + vec2(0., e.y)) - zl(v - vec2(0., e.y))) * .5, s = 0., w = 0.; if (abs(gx) > z * .05) gx = 0.; if (abs(gy) > z * .05) gy = 0.; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec2 k = vec2(float(i), float(j)); vec2 q = v + k * e; float d = zl(q) - z - dot(k, vec2(gx, gy)), g = exp(-abs(d) / (z * .012 + .03)); s += texture2D(tO, q).r * g; w += g; } return w > .001 ? s / w : 1.; }
      vec3 agx(vec3 c){ const mat3 A = mat3(.856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859), B = mat3(1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405);
        c = A * max(c, vec3(1e-6)); c = clamp((log2(c) + 12.47393) / 16.5, 0., 1.); vec3 x2 = c * c, x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232; c = pow(max(c, 0.), vec3(1.36)); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.36); return pow(max(B * pow(max(c, 0.), vec3(1.)), 0.), vec3(2.2)); }
      void main(){ vec4 s = texture2D(tC, v); vec3 c = s.rgb; float o = uAO > .5 ? ao() : 1.; c *= o; float ref = clamp((1. - s.a) / .9, 0., 1.);
        if (uSSR > .5 && ref > .03) { vec3 p = pos(v), w = (uCV * vec4(p, 1.)).xyz, V = normalize(p); float liso = smoothstep(.55, .95, ref); vec2 g = vec2(vn(w.xz * 9. + uT * .7) - .5, vn(w.xz * 9. + 40. - uT * .6) - .5) * mix(.16, .022, liso) * mix(1., .07, smoothstep(7., 42., length(p))); vec3 N = normalize((uV * vec4(normalize(vec3(g.x, 1., g.y)), 0.)).xyz), R = reflect(V, N); float F = .03 + .97 * pow(1. - clamp(-dot(V, N), 0., 1.), 4.4);
          if (F * ref > .01) { float t = .12 + .3 * h21(gl_FragCoord.xy + fract(uT) * 61.), ta = 0.; vec2 q = v; float hit = 0.; for (int i = 0; i < 30; i++) { vec3 r = p + R * t; vec4 h = uP * vec4(r, 1.); if (h.w <= 0.) break; q = h.xy / h.w * .5 + .5; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) break; float z = pos(q).z; if (r.z < z) { if (z - r.z < .5 + t * .28) { float a = ta, b = t; for (int j = 0; j < 5; j++) { float m = (a + b) * .5; vec3 r2 = p + R * m; vec4 h2 = uP * vec4(r2, 1.); vec2 q2 = h2.xy / h2.w * .5 + .5; if (r2.z < pos(q2).z) { b = m; q = q2; } else a = m; } hit = 1.; } break; } ta = t; t *= 1.24; }
            if (hit > .5) { vec2 b = smoothstep(vec2(0.), vec2(.08), q) * smoothstep(vec2(1.), vec2(.92), q); vec3 rc = mix(texture2D(tB, q).rgb, min(texture2D(tC, q).rgb, vec3(12.)), liso); c = mix(c, rc, F * ref * b.x * b.y); } } }
        vec3 bl = texture2D(tB2, v).rgb; c = mix(c, bl, .035 + .035 * uLluvia); c *= uExp; vec2 q = v - .5; c *= 1. - dot(q, q) * .5;
        c = agx(c * 1.35); float l = dot(c, vec3(.3, .59, .11)); c = mix(c, c * mix(vec3(.93, 1., 1.07), vec3(1.05, 1., .94), smoothstep(.02, .5, l)), mix(.75, .35, uClaro)); c.r += uGolpe * smoothstep(.12, .5, dot(q, q)) * .5;
        gl_FragColor = vec4(pow(max(c, 0.), vec3(1. / 2.2)), 1.); }`, U);
    this.fin = mat(/* glsl */`varying vec2 v; uniform sampler2D t; uniform vec2 uR; uniform float uT; float L(vec3 c){ return dot(c, vec3(.3, .59, .11)); } float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main(){ vec2 e = 1. / uR; vec3 c = texture2D(t, v).rgb, n = texture2D(t, v + vec2(0., e.y)).rgb, s = texture2D(t, v - vec2(0., e.y)).rgb, o = texture2D(t, v - vec2(e.x, 0.)).rgb, r = texture2D(t, v + vec2(e.x, 0.)).rgb; float lc = L(c), ln = L(n), ls = L(s), lo = L(o), lr = L(r), mi = min(lc, min(min(ln, ls), min(lo, lr))), ma = max(lc, max(max(ln, ls), max(lo, lr)));
        vec2 d = vec2(-(ln - ls), lo - lr); float k = ma - mi; vec3 q = c; if (k > .09) { d /= max(min(abs(d.x), abs(d.y)), 1e-3) + .02; d = clamp(d, -4., 4.) * e; q = mix(c, .5 * (texture2D(t, v + d * .17).rgb + texture2D(t, v - d * .17).rgb), smoothstep(.09, .3, k) * .7); }
        q += (4. * c - n - s - o - r) * .11 * (1. - smoothstep(.12, .5, k)); q += (h21(gl_FragCoord.xy + fract(uT * 7.) * 91.) - .5) * .022; gl_FragColor = vec4(q, 1.); }`, { t: { value: this.L.texture }, uR: U.uR, uT: U.uT });
  }
  medida(w, h) {
    this.w = w; this.h = h; this.A.setSize(w, h); this.L.setSize(w, h); this.O.setSize(w >> 1, h >> 1); this.U.uR.value.set(w, h); let a = w, b = h; this.B.forEach((t, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); t.setSize(a, b); if (this.S[i]) this.S[i].setSize(a, b); });
  }
  pasa(m, dst) { this.q.material = m; this.r.setRenderTarget(dst); this.r.render(this.esc, this.cam); }
  dibujar(escena, cam) {
    const r = this.r, U = this.U; U.uP.value.copy(cam.projectionMatrix); U.uPI.value.copy(cam.projectionMatrixInverse); U.uCV.value.copy(cam.matrixWorld); U.uV.value.copy(cam.matrixWorldInverse); U.uNF.value.set(cam.near, cam.far);
    r.setRenderTarget(this.A); r.render(escena, cam); const auto = r.autoClear; r.autoClear = false;
    if (this.cal > 0) this.pasa(this.ao, this.O);
    let src = this.A, w = this.w, h = this.h; for (const t of this.B) { this.baja.uniforms.t.value = src.texture; this.baja.uniforms.e.value.set(1 / w, 1 / h); this.pasa(this.baja, t); src = t; w = t.width; h = t.height; }
    let up = this.B[4]; for (let i = 3; i >= 1; i--) { const u = this.sube.uniforms; u.t.value = up.texture; u.t0.value = this.B[i].texture; u.e.value.set(1 / up.width, 1 / up.height); this.pasa(this.sube, this.S[i]); up = this.S[i]; }
    U.tB2.value = up.texture; this.pasa(this.comp, this.L); this.pasa(this.fin, null); r.autoClear = auto;
  }
}
