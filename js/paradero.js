// Paradero del SITP (módulo de techo volado con testero verde y amarillo) y lo que hay en el andén del hotel.
import * as THREE from 'three';
import { terreno as T } from './suelo.js';
import { Pieza } from './piezas.js';

export const bordillo = x => -277.25 + .1054 * (x + 185); // filo de la calzada norte de la 127 frente al hotel
const AN = -.105, P = (x, d) => [x, bordillo(x) - d];

// frente del módulo hacia +z (la calle); +x mira al bus que llega
export function modulo() {
  const p = new Pieza(), ac = () => p.tono('#a9adad', .36, .7, .5, 0);
  for (const x of [2.05, -1.55]) { ac(); p.en(x, 1.36, -.78).caja(.13, 2.72, .32, .012); p.tono('#6c7172', .4, .8, .5).en(x, 1.36, -.612).caja(.05, 2.6, .012, .002); ac(); p.en(x, .015, -.78).caja(.3, .03, .5, .006); p.en(x, 2.52, .1, 0, -.09).caja(.09, .16, 1.9, .012); }
  p.tono('#e0b400', .45, .1, .6).en(2.12, 1.55, -.78).caja(.012, .42, .16, .002);
  p.tono('#7f8586', .42, .75, .5).en(0, 2.74, .05, 0, -.09).caja(5.0, .035, 2.1, .008); // cubierta
  p.tono('#8d9394', .4, .8, .45); for (let i = 0; i < 9; i++) p.en(0, 2.68 + .009 * (i * 2.1 / 8 - 1.05) * 10, -.95 + i * .25).caja(4.94, .045, .05, .006);
  ac(); for (const z of [-1.0, 1.1]) p.en(0, z > 0 ? 2.84 : 2.65, z).caja(5.04, .13, .05, .012);
  p.tono('#5fae2a', .45, .1, .6); for (const s of [-1, 1]) p.en(s * 2.52, 2.83, .05).caja(.05, .3, 2.2, .008);
  ac(); p.en(.25, .47, -.62).caja(2.7, .04, .3, .012); for (const x of [-.7, 1.2]) p.en(x, .3, -.7).caja(.05, .34, .12, .008); p.en(.25, .92, -.8).caja(3.5, .06, .04, .01);
  p.tono('#0d0e10', .3, .35, .5).en(-2.36, 1.28, .3).caja(.15, 2.2, 1.34, .03); p.en(-2.36, .1, .3).caja(.12, .2, 1.1, .01); // caja de publicidad
  return p.geo();
}
const letrero = nombre => { const c = document.createElement('canvas'); c.width = 1024; c.height = 140; const g = c.getContext('2d'); g.fillStyle = '#6cbb2c'; g.fillRect(0, 0, 1024, 140); g.fillStyle = '#ecc400'; g.beginPath(); g.moveTo(0, 0); g.lineTo(630, 0); g.lineTo(600, 140); g.lineTo(0, 140); g.fill(); g.fillStyle = '#1b1b1b'; g.textBaseline = 'middle'; if (nombre) { g.font = '500 66px Arial, sans-serif'; g.fillText('Módulo', 34, 74); g.fillRect(268, 38, 62, 66); g.fillStyle = '#fff'; g.font = '700 58px Arial, sans-serif'; g.fillText('A', 278, 74); g.fillStyle = '#1b1b1b'; g.font = '700 74px Arial, sans-serif'; g.fillText(nombre, 346, 75); } else { g.font = '700 66px Arial, sans-serif'; g.fillText('Paradero SITP', 60, 75); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .5 }); };
export const testeros = () => { const a = new THREE.PlaneGeometry(2.18, .29).rotateY(Math.PI / 2).translate(2.548, 2.83, .05), b = new THREE.PlaneGeometry(2.18, .29).rotateY(-Math.PI / 2).translate(-2.548, 2.83, .05), g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array], n)); g.setIndex([...a.index.array, ...[...b.index.array].map(i => i + 4)]); return g; };
export const LETRERO = () => [letrero(''), letrero('184A01')];
export const DEL_HOTEL = { x: -284.9, z: bordillo(-284.9) - 1.35, a: AN };

export function anden(S) {
  const M = S.obraP || new Pieza(), C = S.calle;
  // bolardos metálicos en las esquinas del acceso y de la salida
  const b = new Pieza(); b.tono('#2b3036', .45, .55, .6).en(0, 0, 0).torno([[.062, 0], [.062, .74], [.052, .75], [.052, .79], [.062, .80], [.062, .90], [.05, .925], [0, .93]], 18);
  S.poner([[b.geo(), 90]], [[-267.6, 1.5], [-266.0, 2.7], [-264.7, 3.9], [-248.9, 1.4], [-250.3, 2.6], [-323.6, 2.6], [-309.4, 1.5], [-310.9, 2.8]].map(([x, d]) => { const [u, z] = P(x, d); C.estorbo(u, z, .1); return { x: u, z, y: T(u, z), a: 0 }; }));
  // hidrante
  { const [x, z] = P(-276.4, 1.95), y = T(x, z), r = () => M.tono('#b3121c', .3, .15, .6); r(); M.en(x, y, z).torno([[.17, 0], [.17, .04], [.115, .06], [.11, .42], [.135, .43], [.135, .47], [.12, .48], [.12, .54], [.145, .55], [.145, .585], [.115, .60], [.085, .67], [.035, .70], [.035, .76], [0, .765]], 22); for (const [a, l, R] of [[0, .2, .06], [Math.PI, .2, .06], [Math.PI / 2, .22, .078]]) { const dx = Math.sin(a), dz = Math.cos(a); M.en().tubo([[x + dx * .08, y + .4, z + dz * .08], [x + dx * l, y + .4, z + dz * l]], R, 12); M.en().tubo([[x + dx * l, y + .4, z + dz * l], [x + dx * (l + .035), y + .4, z + dz * (l + .035)]], R * 1.25, 8); } C.estorbo(x, z, .2); }
  // poste amarillo de señalización pasando el acceso
  { const [x, z] = P(-243.4, .75), y = T(x, z); M.tono('#d29a12', .45, .3, .6).en(x, y, z).cil(.07, .055, 6.2, 14); M.tono('#17181a', .5, .2, .6); for (const h of [0, .5, 1.0]) M.en(x, y + h, z).cil(.078, .078, .26, 14); C.estorbo(x, z, .12); }
  // segunda talanquera, junto al farol occidental
  { const x = -264.5, z = -291.7, y = T(x, z); M.tono('#17181b', .5, .3, .6).en(x, y + .55, z).caja(.34, 1.1, .34, .03); M.tono('#deded8', .45, .1, .6); for (const k of [-.07, .07]) M.en(x + .1 + k, y + 3.15, z, 0, 0, -.07).caja(.035, 4.6, .035, .006); for (let i = 0; i < 13; i++) M.en(x + .12 + i * .024 - .15, y + 1.05 + i * .345, z, 0, 0, i % 2 ? .75 : -.9).caja(.02, .22, .02, .003); C.estorbo(x, z, .25); }
  if (!S.obraP) S.malla(M);
  // recuadro azul para silla de ruedas
  { const c = document.createElement('canvas'); c.width = 384; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#1765a8'; g.fillRect(0, 0, 384, 256); g.strokeStyle = g.fillStyle = '#eef2f4'; g.lineWidth = 17; g.lineCap = 'round'; g.lineJoin = 'round'; g.translate(192, 128); g.rotate(-Math.PI / 2); g.beginPath(); g.arc(-8, -112, 17, 0, 7); g.fill(); g.beginPath(); g.moveTo(-8, -84); g.lineTo(-4, 6); g.lineTo(48, 8); g.lineTo(72, 82); g.lineTo(92, 74); g.stroke(); g.beginPath(); g.moveTo(-4, -42); g.lineTo(40, -42); g.stroke(); g.beginPath(); g.arc(-4, 46, 56, -2.2, .75, true); g.stroke();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .16; for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? '#0a3560' : '#9aa7ae'; g.fillRect(Math.random() * 384, Math.random() * 256, 1 + Math.random() * 5, 1 + Math.random() * 3); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const q = new THREE.PlaneGeometry(2.05, 1.4, 6, 6), v = q.attributes.position, [cx, cz] = P(-281.2, 1.9), s = Math.sin(AN), k = Math.cos(AN);
    for (let i = 0; i < v.count; i++) { const lz = -v.getX(i), lx = -v.getY(i), x = cx + k * lx + s * lz, z = cz - s * lx + k * lz; v.setXYZ(i, x, T(x, z) + .006, z); q.attributes.normal.setXYZ(i, 0, 1, 0); } const o = S.malla(q, new THREE.MeshStandardMaterial({ map: t, roughness: .7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { sombra: false, orden: 3 }); o.receiveShadow = true; }
}
