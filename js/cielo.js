// Cielo fotográfico, luz de entorno sacada del mismo cielo, niebla y lluvia.
import * as THREE from 'three';
import { U } from './luz.js';

export class Cielo {
  constructor(renderer, escena, lluvioso, despejado) {
    this.r = renderer; this.escena = escena; this.k = 0;
    const u = this.u = { a: { value: lluvioso }, b: { value: despejado }, k: { value: 0 }, uT: U.uT, niebla: { value: new THREE.Color(.33, .36, .38) }, luz: { value: 1 }, giro: { value: 0 }, rayo: { value: 0 } };
    const F = /* glsl */`varying vec3 d; uniform sampler2D a, b; uniform float k, uT, luz, giro, rayo; uniform vec3 niebla;
      vec3 hdr(vec3 c, float m){ float l = max(c.r, max(c.g, c.b)); return c * (1. + m * pow(l, 9.)); }
      vec3 cielo(vec3 n){ float ph = atan(n.z, n.x) / 6.2831853 + giro + uT * .00035, el = asin(clamp(n.y, -1., 1.)) / 1.5707963; vec2 q = vec2(ph, 1. - clamp(el, .004, .998)), dx = vec2(dFdx(el) + dFdy(el)) * .5; float w = max(abs(dFdx(el)), abs(dFdy(el)));
        vec2 gx = vec2(w * .5, 0.), gy = vec2(0., w); vec3 c = hdr(textureGrad(a, q, gx, gy).rgb, .6); if (k > .002) c = mix(c, hdr(textureGrad(b, q, gx, gy).rgb, 5.), k); return c; }`;
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, toneMapped: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }',
      fragmentShader: F + 'void main(){ vec3 n = normalize(d), c = cielo(n) * luz; float h = smoothstep(.0, mix(.2, .07, k), n.y); c = mix(niebla, c, h) + rayo * vec3(.7, .8, 1.) * (.4 + h); gl_FragColor = vec4(c, 1.); }' });
    this.malla = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), this.mat); this.malla.frustumCulled = false; this.malla.renderOrder = 50; escena.add(this.malla);
    // para la luz: mismo cielo arriba, calle y casas reflejando abajo
    this.eEnv = new THREE.Scene(); this.mEnv = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...u, uT: { value: 0 } }, toneMapped: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: F + 'void main(){ vec3 n = normalize(d), c = cielo(vec3(n.x, max(n.y, .02), n.z)); vec3 s = mix(vec3(.105, .1, .092), vec3(.2, .185, .16), k); c = mix(s, c, smoothstep(-.03, .05, n.y)); gl_FragColor = vec4(c, 1.); }' })); this.eEnv.add(this.mEnv);
    this.pm = new THREE.PMREMGenerator(renderer); escena.fog = new THREE.FogExp2(0x000000, .0021);
    this.sol = new THREE.DirectionalLight(0xfff0dc, 0); this.sol.castShadow = false; this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.bias = -.0004; this.sol.shadow.normalBias = .06; const c = this.sol.shadow.camera; c.left = c.bottom = -70; c.right = c.top = 70; c.near = 1; c.far = 320; escena.add(this.sol, this.sol.target);
    this.dir = new THREE.Vector3(.45, .72, .38).normalize(); this.poner(0);
  }
  poner(k) { // 0 aguacero, 1 escampado
    this.k = k; this.u.k.value = k; const n = this.u.niebla.value; n.setRGB(.30 + .30 * k, .325 + .35 * k, .335 + .43 * k); this.escena.fog.color.copy(n); this.escena.fog.density = .00165 - .00105 * k;
    const v = this.env; this.env = this.pm.fromScene(this.eEnv, 0, .1, 100); this.escena.environment = this.env.texture; this.escena.environmentIntensity = 1.05 - .1 * k; v?.dispose();
    this.sol.intensity = 3.4 * Math.max(0, k * 1.4 - .4); this.sol.castShadow = this.sol.intensity > .1; U.uLluvia.value = 1 - k; U.uMojado.value = 1 - .55 * k; U.uNoche.value = .55 - .5 * k;
  }
  paso(cam, foco) { this.malla.position.copy(cam.position); if (this.sol.castShadow) { const t = 140 / 2048, x = Math.round(foco.x / t) * t, z = Math.round(foco.z / t) * t; this.sol.target.position.set(x, foco.y, z); this.sol.position.copy(this.sol.target.position).addScaledVector(this.dir, 160); } }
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
