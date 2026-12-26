// Demarcación del cruce de la 127 con 15, medida sobre el ortofoto: malla amarilla, cebras, líneas de pare, achurado, carriles, flechas y zigzag de paraderos.
import * as THREE from 'three';
import { parchar } from './luz.js';
import { piso, via } from './suelo.js';

const BL = [.78, .78, .75], AM = [.72, .42, .05];
export function demarcar(escena) {
  const P = [], N = [], C = [], U_ = [], I = [];
  // tira apoyada en la calzada, partida en tramos cortos para seguir la pendiente
  const tira = (a, b, w, c = BL) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / 1.2)), nx = -dz / l * w / 2, nz = dx / l * w / 2; for (let i = 0; i < n; i++) { const p = [a[0] + dx * i / n, a[1] + dz * i / n], q = [a[0] + dx * (i + 1) / n, a[1] + dz * (i + 1) / n]; if (via((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) < .05) continue; const o = P.length / 3; for (const [x, z, u] of [[p[0] - nx, p[1] - nz, 0], [p[0] + nx, p[1] + nz, 1], [q[0] + nx, q[1] + nz, 1], [q[0] - nx, q[1] - nz, 0]]) { P.push(x, piso(x, z) + .012, z); N.push(0, 1, 0); C.push(...c); U_.push(u * w, w); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
  const linea = (L, w, c, on = 0, off = 0) => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; if (!on) { tira(a, b, w, c); continue; } const l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = t => [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]; for (let t = 0; t < l; t += on + off) tira(f(t), f(Math.min(l, t + on)), w, c); } };
  // cebra: esquinas a→b (a lo ancho de la vía) y vector del trazo
  const cebra = (a, b, t, paso = .98, w = .47) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / paso); for (let i = 0; i < n; i++) { const k = (i + .5) / n, p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; tira(p, [p[0] + t[0], p[1] + t[1]], w); } };
  const flecha = (x, z, a, L = 4.6) => { const s = Math.sin(a), c = Math.cos(a), q = (u, v) => [x + s * u + c * v, z + c * u - s * v]; tira(q(0, 0), q(L * .62, 0), .17); for (let i = 0; i < 5; i++) { const h = L * .38 / 5; tira(q(L * .62 + i * h, 0), q(L * .62 + (i + 1) * h, 0), .84 * (1 - (i + .5) / 5)); } };
  // malla amarilla de no bloquear
  const no = [-173.4, -278.4], ne = [-150.3, -276.6], so = [-176.7, -235.2], se = [-153.1, -233.1]; linea([no, ne, se, so, no], .27, AM); tira(no, se, .27, AM); tira(ne, so, .27, AM);
  // cebras de los ocho brazos
  cebra([-175.1, -285.4], [-166.7, -285.0], [.1, 4.2]); cebra([-157.1, -283.9], [-150.1, -283.6], [.1, 4.1]); cebra([-183.4, -277.3], [-183.2, -270], [4.3, .3]); cebra([-183.3, -247.2], [-183.2, -240.4], [4.2, .3]);
  cebra([-147, -271.2], [-146.9, -262.6], [4.3, .3]); cebra([-149.6, -243.3], [-150, -230], [4.1, .3]); cebra([-177.5, -230.8], [-170.6, -230.6], [0, 4.3]); cebra([-162.6, -227.5], [-151.3, -227.2], [0, 4.2]);
  // líneas de pare
  for (const [a, b] of [[[-174.4, -287.5], [-166.9, -287.2]], [[-185.4, -248.4], [-185.1, -241.4]], [[-162.5, -222.2], [-151.2, -221.9]], [[-141.2, -270.8], [-141, -262.4]]]) tira(a, b, .42);
  // achurado de la calzada sur antes del cruce
  const A = [[-227.1, -254.8, -251.8], [-222.9, -254.6, -251.4], [-218.6, -254.4, -250.9], [-214.3, -254.1, -250.2], [-209.6, -253.6, -249.6], [-205, -253.2, -249.3], [-200.4, -252.7, -248.8], [-195.7, -252.1, -248.4], [-190.7, -251.6, -247.9], [-185.7, -251.1, -247.3]]; for (const [x, z0, z1] of A) tira([x, z0], [x + 3.7, z1], 1.0); linea([[-232, -254.6], ...A.map(q => [q[0], q[1] - .1]), [-180.8, -250.6]], .12); linea([[-229, -252], ...A.map(q => [q[0] + 4, q[2] + .15])], .12);
  // carriles
  linea([[-330, -288.6], [-300, -285.2], [-261.6, -281.2], [-228, -277.7], [-186, -273.7]], .12, BL, 3, 5); linea([[-330, -291.4], [-262, -284.2], [-228, -280.7], [-190, -277]], .10, AM);
  linea([[-330, -260.2], [-262, -252.6], [-229, -248.9], [-186, -244.7]], .12, BL, 3, 5); linea([[-169.3, -312], [-169.5, -288]], .12); linea([[-168.6, -420], [-169.3, -312]], .12, BL, 3, 5); linea([[-150.9, -420], [-151.2, -316], [-151.9, -291]], .12, BL, 3, 5);
  linea([[-140, -266.6], [-104, -264.2], [-60, -260.8]], .12, BL, 3, 5); linea([[-142, -240.2], [-104, -236.6], [-60, -233.4]], .12, BL, 3, 5); linea([[-159, -221.5], [-159.6, -212]], .12); linea([[-155.2, -221.5], [-155.8, -212]], .12); linea([[-159.6, -212], [-162, -130]], .12, BL, 3, 5); linea([[-155.8, -212], [-158.2, -130]], .12, BL, 3, 5); linea([[-174.2, -224], [-177, -130]], .12, BL, 3, 5);
  flecha(-153.6, -289.4, Math.PI); flecha(-150.7, -289.4, Math.PI); flecha(-126.4, -239.6, 1.5); flecha(-315.4, -288.2, -1.45); flecha(-157.2, -213.5, Math.PI); flecha(-153.6, -213.5, Math.PI);
  // zigzag de paraderos
  linea([[-286.7, -284.5], [-285.3, -286.6], [-284.5, -284.1], [-283.7, -286.2], [-282.8, -284.1], [-282, -286.1], [-280.9, -283.6], [-280.2, -285.8], [-279.5, -283.4]], .2); linea([[-102.4, -235.1], [-101.3, -232.7], [-100.2, -235], [-99.1, -232.6], [-98, -234.9], [-96.8, -232.4], [-95.2, -234.8]], .2); linea([[-87, -234.2], [-85.7, -231.8], [-84.6, -234], [-83.4, -231.7], [-82.3, -233.9], [-81, -231.6], [-79.8, -233.8]], .2);
  const g = new THREE.BufferGeometry(), f = (n, v, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, k)); f('position', P, 3); f('normal', N, 3); f('color', C, 3); f('uv', U_, 2); g.setIndex(I);
  const m = parchar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), { clave: 'demarca', // pintura gastada por las llantas
    color: 'float ga = fbm(vW.xz * .55 + 3.) * .6 + fbm(vW.xz * 3.7) * .4, gr = vn(vW.xz * 34.) * .5 + vn(vW.xz * 90.) * .5; diffuseColor.a = smoothstep(.80, .52, ga) * mix(.72, 1., smoothstep(.2, .45, gr)) * .95; diffuseColor.rgb *= .74 + .36 * fbm(vW.xz * 1.9); diffuseColor.rgb *= mix(1., .7, uMojado);', rugosidad: 'roughnessFactor = mix(.78, .35, uMojado);' });
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 3; o.frustumCulled = false; escena.add(o); return o;
}
