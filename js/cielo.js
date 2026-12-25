// Cielo fotográfico, luz de entorno sacada del mismo cielo, niebla y lluvia.
import * as THREE from 'three';
import { U } from './luz.js';

const X_ = new THREE.Vector3(), Y_ = new THREE.Vector3();

// posición del sol: fecha y hora de Bogotá → vector (x oriente, y arriba, z sur) y altura en grados
export function solEn(fecha, h, la = 4.7018, lo = -74.0413) {
  const R = Math.PI / 180, n = Math.floor((Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) - Date.UTC(fecha.getFullYear(), 0, 0)) / 864e5), g = 2 * Math.PI / 365 * (n - 1 + (h - 12) / 24);
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g)), d = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const H = ((h * 60 + eq + 4 * lo + 300) / 4 - 180) * R, p = la * R, y = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H), x = -Math.cos(d) * Math.sin(H), nor = Math.cos(p) * Math.sin(d) - Math.sin(p) * Math.cos(d) * Math.cos(H);
  return { dir: new THREE.Vector3(x, y, -nor).normalize(), el: Math.asin(y) / R, az: (Math.atan2(x, nor) / R + 360) % 360 };
}

export class Cielo {
  constructor(renderer, escena, lluvioso, despejado) {
    this.r = renderer; this.escena = escena; this.k = 0;
    const u = this.u = { a: { value: lluvioso }, b: { value: despejado }, k: { value: 0 }, uT: U.uT, niebla: { value: new THREE.Color(.33, .36, .38) }, luz: { value: 1 }, giro: { value: 0 }, rayo: { value: 0 }, sDir: { value: new THREE.Vector3(.45, .72, .38).normalize() }, cCen: { value: new THREE.Color() }, cHor: { value: new THREE.Color() }, cHorS: { value: new THREE.Color() }, cSol: { value: new THREE.Color() }, cNubL: { value: new THREE.Color() }, cNubS: { value: new THREE.Color() }, uNub: { value: 1 } };
    const F = /* glsl */`varying vec3 d; uniform sampler2D a, b; uniform float k, uT, luz, giro, rayo; uniform vec3 niebla, sDir, cCen, cHor, cHorS, cSol, cNubL, cNubS; uniform float uNub;
      vec3 claro(vec3 n, vec3 f){ float e = clamp(n.y, 0., 1.), mu = max(dot(n, sDir), 0.), a = dot(normalize(n.xz + 1e-5), normalize(sDir.xz + 1e-5)) * .5 + .5; a *= a; vec3 h = mix(cHor, cHorS, a), s = mix(h, cCen, pow(e, .48)); s += cSol * (.10 * pow(mu, 5.) * (1. - e * .5) + .35 * pow(mu, 90.) + 2.4 * pow(mu, 1800.)); s += cSol * 60. * smoothstep(.99990, .99996, dot(n, sDir));
        float nb = smoothstep(.46, .78, min(f.r, f.g) / max(f.b, .001)) * uNub * smoothstep(.0, .16, e); float l = dot(f, vec3(.3, .59, .11)); vec3 c = mix(cNubS, cNubL, smoothstep(.10, .72, l)) + cSol * .5 * pow(mu, 9.) * l; return mix(s, mix(c, h, .35 * (1. - smoothstep(.05, .4, e))), nb); }
      vec3 hdr(vec3 c, float m){ float l = max(c.r, max(c.g, c.b)); return c * (1. + m * pow(l, 9.)); }
      vec3 cielo(vec3 n){ float ph = atan(n.z, n.x) / 6.2831853 + giro + uT * .00035, el = asin(clamp(n.y, -1., 1.)) / 1.5707963; vec2 q = vec2(ph, 1. - clamp(el, .004, .998)), dx = vec2(dFdx(el) + dFdy(el)) * .5; float w = max(abs(dFdx(el)), abs(dFdy(el)));
        vec2 gx = vec2(w * .5, 0.), gy = vec2(0., w); vec3 c = hdr(textureGrad(a, q, gx, gy).rgb, .6); if (k > .002) c = mix(c, claro(n, textureGrad(b, q, gx, gy).rgb), k); return c; }`;
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, toneMapped: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }',
      fragmentShader: F + 'void main(){ vec3 n = normalize(d), c = cielo(n) * luz; float h = smoothstep(.0, mix(.2, .07, k), n.y); c = mix(niebla, c, h) + rayo * vec3(.7, .8, 1.) * (.4 + h); gl_FragColor = vec4(c, 1.); }' });
    this.malla = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), this.mat); this.malla.frustumCulled = false; this.malla.renderOrder = 50; escena.add(this.malla);
    // para la luz: mismo cielo arriba, calle y casas reflejando abajo
    this.eEnv = new THREE.Scene(); this.mEnv = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...u, uT: { value: 0 } }, toneMapped: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: F + 'void main(){ vec3 n = normalize(d), c = cielo(vec3(n.x, max(n.y, .02), n.z)); vec3 s = mix(vec3(.105, .1, .092), vec3(.2, .185, .16) * (dot(cHor + cHorS, vec3(.25)) + dot(cSol, vec3(.12)) * max(sDir.y, 0.)) * 1.05, k); c = mix(s, c, smoothstep(-.03, .05, n.y)); gl_FragColor = vec4(c, 1.); }' })); this.eEnv.add(this.mEnv);
    this.pm = new THREE.PMREMGenerator(renderer); escena.fog = new THREE.FogExp2(0x000000, .0021);
    this.sol = new THREE.DirectionalLight(0xfff0dc, 0); this.sol.castShadow = false; this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.bias = -.0004; this.sol.shadow.normalBias = .06; const c = this.sol.shadow.camera; c.left = c.bottom = -70; c.right = c.top = 70; c.near = 1; c.far = 320; escena.add(this.sol, this.sol.target);
    this.dir = this.u.sDir.value; this.radio = 70; this.hora(null, 48); this.poner(0);
  }
  // colores del cielo y de la luz según la altura del sol (grados)
  hora(dir, el) {
    if (dir) this.dir.copy(dir); const E = [-14, -6, -1, 4, 12, 28, 60], T = {
      cCen: [[.004, .006, .018], [.018, .028, .075], [.05, .085, .2], [.075, .14, .32], [.075, .16, .40], [.062, .15, .41], [.052, .135, .39]], cHor: [[.02, .018, .022], [.07, .07, .11], [.22, .22, .30], [.36, .38, .44], [.46, .54, .64], [.50, .60, .74], [.54, .64, .78]], cHorS: [[.025, .02, .02], [.30, .14, .08], [.85, .38, .16], [.95, .58, .30], [.80, .70, .55], [.64, .70, .78], [.60, .68, .80]],
      cSol: [[0, 0, 0], [0, 0, 0], [.35, .10, .03], [1, .50, .21], [1, .76, .50], [1, .90, .76], [1, .955, .89]], cNubL: [[.02, .02, .025], [.10, .08, .10], [.75, .42, .32], [.95, .66, .48], [.98, .86, .74], [1, .96, .92], [1, .98, .96]], cNubS: [[.01, .01, .014], [.05, .05, .08], [.2, .17, .22], [.3, .28, .32], [.38, .40, .45], [.42, .45, .52], [.42, .46, .54]], x: [[0, .95, 9], [0, .8, 6.5], [.12, .5, 3.6], [1.2, .26, 2.75], [2.5, .08, 2.4], [3.5, .03, 2.3], [3.9, .03, 2.2]] };
    let i = 0; while (i < 5 && el > E[i + 1]) i++; const f = Math.min(1, Math.max(0, (el - E[i]) / (E[i + 1] - E[i]))), m = k => T[k][i].map((a, j) => a + (T[k][i + 1][j] - a) * f); for (const k of ['cCen', 'cHor', 'cHorS', 'cSol', 'cNubL', 'cNubS']) this.u[k].value.setRGB(...m(k)); const [int, noc, exp] = m('x'); this.int = int; this.noche = noc; this.exp = exp; this.el = el;
  }
  poner(k) { // 0 aguacero, 1 escampado
    this.k = k; this.u.k.value = k; const n = this.u.niebla.value; n.copy(this.u.cHor.value).lerp(this.u.cHorS.value, .35).lerp(new THREE.Color(.30, .325, .335), 1 - k); this.escena.fog.color.copy(n); this.escena.fog.density = .00165 - .00105 * k;
    const v = this.env; this.env = this.pm.fromScene(this.eEnv, 0, .1, 100); this.escena.environment = this.env.texture; this.escena.environmentIntensity = 1.05 - .1 * k; v?.dispose();
    this.sol.intensity = this.int * Math.max(0, k * 1.4 - .4); this.sol.color.copy(this.u.cSol.value); this.sol.castShadow = this.sol.intensity > .1; U.uLluvia.value = 1 - k; U.uMojado.value = 1 - .55 * k; U.uNoche.value = .55 * (1 - k) + this.noche * k;
  }
  alcance(R, px) { if (px && this.sol.shadow.mapSize.x !== px) { this.sol.shadow.mapSize.set(px, px); this.sol.shadow.map?.dispose(); this.sol.shadow.map = null; } if (Math.abs(R / this.radio - 1) > .06) { this.radio = R; const c = this.sol.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.far = 320 + R * 2.4; c.updateProjectionMatrix(); this.sol.shadow.normalBias = .03 + R * .0006; this.sol.shadow.bias = -.0002 - R * 2e-6; } }
  paso(cam, foco) {
    this.malla.position.copy(cam.position); if (!this.sol.castShadow) return; const D = this.dir, t = 2 * this.radio / this.sol.shadow.mapSize.x, a = X_.set(D.z, 0, -D.x).normalize(), b = Y_.crossVectors(D, a), u = Math.round(foco.dot(a) / t) * t, v = Math.round(foco.dot(b) / t) * t, w = foco.dot(D);
    this.sol.target.position.set(0, 0, 0).addScaledVector(a, u).addScaledVector(b, v).addScaledVector(D, w); this.sol.position.copy(this.sol.target.position).addScaledVector(D, 160 + this.radio * 1.2); this.sol.target.updateMatrixWorld();
  }
}

// Lluvia: hilos de agua con caída en el sombreador, siempre alrededor de la cámara
export class Lluvia {
  constructor(escena, n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; this.n = n;
    this.u = { uT: U.uT, uL: U.uLluvia, uC: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector2(1.6, .7) }, uTer: U.uTer, uCol: { value: new THREE.Color(.62, .66, .7) } };
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: this.u, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `attribute vec4 s; uniform float uT; uniform vec3 uC; uniform vec2 uV; varying vec2 v; varying float o;
        void main(){ float R = s.w < .5 ? 9. : 26., H = R * .9, vel = 8.5 + s.z * 3.; vec3 p = vec3(s.x * R * 2., -uT * vel + s.y * H * 2., s.z * 17.3 * R); p.x += uV.x * uT; p.z += uV.y * uT; p = mod(p - uC + vec3(R, H, R), vec3(R, H, R) * 2.) - vec3(R, H, R) + uC;
          vec3 ej = normalize(vec3(-uV.x, vel, -uV.y)), ha = normalize(cameraPosition - p), l = normalize(cross(ej, ha)); float d = length(cameraPosition - p), an = max(.0022, d * .00075) , la = (.34 + .3 * s.z); vec3 q = p + l * position.x * an * 2. + ej * position.y * la; v = vec2(position.x + .5, position.y); o = smoothstep(R, R * .55, d) * smoothstep(.7, 1.6, d) * (s.w < .5 ? .30 : .2); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
      fragmentShader: 'varying vec2 v; varying float o; uniform float uL; uniform vec3 uCol; void main(){ float a = (1. - abs(v.x * 2. - 1.)) * sin(v.y * 3.1416); gl_FragColor = vec4(uCol, a * o * uL); }' }));
    this.o.frustumCulled = false; this.o.renderOrder = 60; escena.add(this.o);
  }
  paso(cam) { this.u.uC.value.copy(cam.position); this.o.visible = U.uLluvia.value > .02; }
}
