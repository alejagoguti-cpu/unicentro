// El barrio completo: carga de datos, escena, clima, choques, direcciones reales y calidad según el equipo.
import * as THREE from 'three';
import * as D from './datos.js';
import { U } from './luz.js';
import { crearSuelo, terreno, piso, clase, via, edificado } from './suelo.js';
import { crearEdificios, muros } from './edificios.js';
import { quitar } from './fuera.js';
import { PATIO_HOTEL } from './patio.js';
import { demarcar } from './cruce.js';
import { FUERA_VECINOS } from './vecinos.js';
import { Cielo, Lluvia, solEn } from './cielo.js';
import { Acabado } from './post.js';
import { recursosArboles, Bosque } from './arboles.js';
import { recursosCarros, Carros } from './carros.js';
import { recursosCalle, Calle } from './calle.js';
import { recursosSitios, Sitios } from './sitios.js';
import { recursosLejos, Lejos } from './lejos.js';
import { SombraLejana } from './sombra.js';

export { terreno, piso, clase, via, edificado, muros };
const Z = 'z/34/', PESO = 35.4e6;
export const NIVEL = [ // teléfono, intermedio, computador
  { lf: 256, lo: 512, ld: 512, lb: 512, llu: 2600, px: 1, min: .5, luces: 2 },
  { lf: 384, lo: 1024, ld: 512, lb: 512, llu: 5500, px: 1.25, min: .55, luces: 3 },
  { lf: 512, lo: 1024, ld: 1024, lb: 1024, llu: 9000, px: 1.5, min: .6, luces: 4 },
];

export async function crearMundo(lienzo, cal, avance, extra = []) {
  D.MEM.chico = cal === 0; const N = D.MEM.minimo ? { ...NIVEL[0], lf: 128, lb: 256, ld: 256, px: .8, luces: 1 } : NIVEL[cal], r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
  const esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .08, 9000), dec = o => ({ premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...o });
  let hechos = 0; const TAREAS = 9, ver = t => avance(Math.min(.97, D.recibido / PESO * .8 + hechos / TAREAS * .2), t), listo = t => { hechos++; ver(t); }, resp = () => new Promise(f => setTimeout(f)); const cortar = D.alRecibir(() => ver()), detalle = async (C, u) => { const g = await D.imagen(u); for (let i = 0; i < 10; i++) C.poner(i, await createImageBitmap(g, 0, i * 1024, 1024, 1024, dec())); g.close(); C.mips(); };
  ver('Trayendo el barrio');
  const [m, capas, t, hot] = await Promise.all([D.json(Z + 'm.json'), D.json('g/capas.json'), D.caja(Z + 'g.png'), D.json(Z + 'hotel.json')]); m.hotel = hot; quitar(hot.f, hot.h); quitar(FUERA_VECINOS);
  const recursos = Promise.all([recursosArboles(r), recursosCarros(r), recursosCalle(m), recursosSitios(), recursosLejos(Z), ...extra.map(f => f())]); recursos.catch(() => {});
  const [c1, c2, ent] = await Promise.all(['g/cielo1.webp', 'g/cielo2.webp', Z + 'ent.webp'].map(async (u, i) => D.menor(await D.imagen(u), i < 2 ? 2048 : 1536))); listo('Pavimentando la 15');
  const DC = new D.Capas(r, N.ld, 10), DN = new D.Capas(r, N.ld, 10, { srgb: false }); if (cal) await Promise.all([detalle(DC, 'g/det_c.webp'), detalle(DN, 'g/det_n.webp')]); else { await detalle(DC, 'g/det_c.webp'); await detalle(DN, 'g/det_n.webp'); } U.uDetC.value = DC.tex; U.uDetN.value = DN.tex;
  const O = new D.Capas(r, N.lo, 9, { repetir: false }); await D.porTandas([...Array(9)], async (_, i) => O.poner(i, await D.imagen(`${Z}a${i % 3}${i / 3 | 0}.webp`))); O.mips(); U.uOrto.value = O.tex; U.uEnt.value = D.textura(ent, { guardar: true }); { const [a, b] = await Promise.all([D.imagen(Z + 'lote.webp'), D.imagen(Z + 'lote_a.webp')]); U.uLote.value = D.textura(a); U.uLoteA.value = D.textura(b, { srgb: false }); } listo('Levantando fachadas');
  const F = new D.Capas(r, N.lf, m.fotos.length + 8), cargar = async (C, i, u) => { C.poner(i, await D.imagen(u)); }, d3 = n => String(n).padStart(3, '0');
  await D.porTandas([...m.fotos.map(id => `g/f/${d3(id)}.webp`), ...[...Array(8)].map((_, i) => `g/f/m${i}.webp`)], (u, i) => cargar(F, i, u)); F.mips();
  const BJ = new D.Capas(r, N.lb, m.bajos.length, { alto: N.lb / 2 }); await D.porTandas(m.bajos, (id, i) => cargar(BJ, i, `g/b/${d3(id)}.webp`)); BJ.mips(); listo('Sembrando los árboles del censo');
  crearSuelo(t, esc, m); await resp(); crearEdificios(t, esc, F.tex, m, capas, BJ.tex); listo('Parqueando carros'); await resp();
  const [RA, RV, RC, RS, RL] = await recursos; const bosque = new Bosque(esc, t, RA, cal); listo('Colgando cables'); await resp();
  const carros = new Carros(esc, t, RV, cal, m); await resp(); carros.estacionar(PATIO_HOTEL); demarcar(esc, cal); const calle = new Calle(esc, t, RC, m, carros, cal); listo('Abriendo el hotel'); await resp();
  const sitios = new Sitios(esc, t, RS, calle, RC, F.tex, m, capas, cal); listo('Subiendo los cerros'); await resp();
  const cielo = new Cielo(r, esc, D.textura(c1, { repetir: true, guardar: true }), D.textura(c2, { repetir: true, guardar: true })), llu = new Lluvia(esc, N.llu), A = new Acabado(r, cal), lejos = new Lejos(esc, RL, cielo); listo('Llamando la lluvia'); cortar();

  const M = { r, esc, cam, cal, m, clase, bosque, carros, calle, sitios, cielo, llu, A, lejos, ent, sol: 0, meta: null, t: 0, razon: Math.min(devicePixelRatio || 1, N.px) };
  U.uCalidad.value = cal; A.U.uExp.value = 2.3;

  // ——— tamaño y resolución que se ajusta sola para mantener la fluidez ———
  M.medida = () => { const w = Math.max(2, Math.round(innerWidth * M.razon)), h = Math.max(2, Math.round(innerHeight * M.razon)); const s = M.fotando ? 0 : Math.min(2, devicePixelRatio || 1, Math.sqrt((D.MEM.minimo ? 7e5 : [1.5e6, 2.6e6, 4.2e6][cal]) / (innerWidth * innerHeight))), W = Math.max(w, Math.round(innerWidth * s)), H = Math.max(h, Math.round(innerHeight * s)); M.W = w; M.H = h; if (r.domElement.width !== W || r.domElement.height !== H) r.setSize(W, H, false); A.medida(w, h, W, H); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
  addEventListener('resize', M.medida); M.medida(); M.razonMin = N.min * Math.min(1, Math.min(devicePixelRatio || 1, N.px)); const mx = Math.min(devicePixelRatio || 1, N.px); let ac = 0, nc = 0;
  M.fluidez = dt => { if (dt > .25) return; ac += dt; nc++; if (ac < 1.6) return; const f = nc / ac; ac = nc = 0; let q = M.razon; if (f < 27) q *= .82; else if (f < 42) q *= .92; else if (f > 57 && q < mx) q *= 1.06; q = Math.min(mx, Math.max(N.min * Math.min(1, mx), q)); if (Math.abs(q - M.razon) > .03) { M.razon = q; M.medida(); } };

  // en celulares, la geometría que no cambia se borra de la memoria del navegador cuando ya está en la tarjeta gráfica
  M.aligerar = () => { if (!D.MEM.chico) return; const soltar = function () { this.array = new this.array.constructor(0); }; esc.traverse(o => { const g = o.geometry; if (!g || o.isSkinnedMesh) return; if (!g.boundingSphere && g.attributes.position) g.computeBoundingSphere(); for (const a of [...Object.values(g.attributes), g.index]) if (a?.isBufferAttribute && !a.isInstancedBufferAttribute && a.usage === THREE.StaticDrawUsage) a.onUpload(soltar); }); };

  // ——— clima ———
  M.clima = (k, ya) => { M.meta = k; if (ya) { M.sol = k; cielo.poner(k); } };
  // hora y fecha: posición real del sol en Bogotá
  const lejana = new SombraLejana(r, bosque); M.fecha = new Date(2026, 1, 20); M.h = 9.5;
  M.hora = (h, fecha) => { if (fecha) M.fecha = fecha; M.h = h; const s = M.sols = solEn(M.fecha, h); cielo.hora(s.dir, s.el); cielo.poner(M.sol); lejana.poner(s.dir); A.U.uExp.value = 2.3 + (cielo.exp - 2.3) * M.sol; U.uSolOn.value = cielo.sol.castShadow ? 1 : 0; };
  // ——— piso y choques ———
  M.altura = (x, z) => piso(x, z) + sitios.altura(x, z);
  const caja = (p, r_, x, z, a, mw, md) => { const dx = p.x - x, dz = p.z - z, c = Math.cos(a), s = Math.sin(a); let u = dx * c - dz * s, v = dx * s + dz * c; const pu = mw + r_ - Math.abs(u), pv = md + r_ - Math.abs(v); if (pu <= 0 || pv <= 0) return; if (pu < pv) u += u < 0 ? -pu : pu; else v += v < 0 ? -pv : pv; p.x = x + u * c + v * s; p.z = z - u * s + v * c; }, circ = (p, r_, x, z, q) => { const dx = p.x - x, dz = p.z - z, m = q + r_, d = Math.hypot(dx, dz); if (d < m && d > 1e-5) { p.x = x + dx / d * m; p.z = z + dz / d * m; } };
  const B = 596; M.extra = [];
  M.chocar = (p, r_, v) => {
    for (let it = 0; it < 2; it++) {
      carros.cajas(p.x, p.z, (x, z, a, l, w) => { if (Math.abs(p.x - x) + Math.abs(p.z - z) < l + w + 2) caja(p, r_, x, z, a, w, l); }); bosque.troncos(p.x, p.z, (x, z, q) => circ(p, r_, x, z, q)); calle.choques(p.x, p.z, (x, z, q) => circ(p, r_, x, z, q));
      for (const b of sitios.cajas) if (Math.abs(p.x - b[0]) + Math.abs(p.z - b[1]) < b[3] + b[4] + 3) caja(p, r_, b[0], b[1], b[2], b[3], b[4]); for (const c of M.extra) if (c.p !== p) circ(p, r_, c.p.x, c.p.z, c.r);
      const gx = Math.floor(p.x / 8), gz = Math.floor(p.z / 8); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = muros.malla.get((gx + i) * 4096 + gz + j); if (l) for (const s of l) { const ex = s[2] - s[0], ez = s[3] - s[1], L = ex * ex + ez * ez; if (L < 1e-4) continue; const px = p.x - s[0], pz = p.z - s[1], t_ = (px * ex + pz * ez) / L, d = px * s[4] + pz * s[5]; if (t_ >= 0 && t_ <= 1) { if (d < r_ && d > -1.1) { p.x += s[4] * (r_ - d); p.z += s[5] * (r_ - d); } } else if (d > -.05) circ(p, r_, s[0] + ex * (t_ < 0 ? 0 : 1), s[1] + ez * (t_ < 0 ? 0 : 1), 0); } }
    }
    p.x = Math.max(-B, Math.min(B, p.x)); p.z = Math.max(-B, Math.min(B, p.z));
    if (v && clase(p.x, p.z) === 12 && clase(v.x, v.z) !== 12) { const x = p.x; if (clase(x, v.z) !== 12) p.z = v.z; else if (clase(v.x, p.z) !== 12) p.x = v.x; else { p.x = v.x; p.z = v.z; } }
  };
  // corte del segmento de la cámara contra los muros: fracción libre
  M.visual = (x0, z0, x1, z1) => { let f = 1; const dx = x1 - x0, dz = z1 - z0, a = Math.floor(Math.min(x0, x1) / 8) - 1, b = Math.floor(Math.max(x0, x1) / 8) + 1, c = Math.floor(Math.min(z0, z1) / 8) - 1, d = Math.floor(Math.max(z0, z1) / 8) + 1; for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const l = muros.malla.get(i * 4096 + j); if (l) for (const s of l) { const ex = s[2] - s[0], ez = s[3] - s[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue; const px = s[0] - x0, pz = s[1] - z0, t_ = (px * ez - pz * ex) / den, u = (px * dz - pz * dx) / den; if (t_ > 0 && t_ < f && u > -.02 && u < 1.02) f = t_; } } return f; };
  M.despejado = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / 1.5); for (let i = 1; i < n; i++) if (clase(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n) === 12) return false; return true; };
  const q = { x: 0, z: 0 };
  M.libre = (x, z, r_ = .4) => { if (clase(x, z) === 12 || Math.abs(x) > B || Math.abs(z) > B) return false; q.x = x; q.z = z; M.chocar(q, r_); return Math.hypot(q.x - x, q.z - z) < .02; };
  M.hueco = (x, z, r_ = .5, desde = 0, anden = false) => { for (let R = desde; R < 60; R += .7) for (let a = 0; a < 16; a++) { const X = x + Math.cos(a * .3927 + R) * R, Q = z + Math.sin(a * .3927 + R) * R; if ((!anden || via(X, Q) < -.3) && M.libre(X, Q, r_)) return new THREE.Vector3(X, 0, Q); if (!R) break; } return new THREE.Vector3(x, 0, z); };
  // ——— dirección real más cercana ———
  const GD = new Map(); for (const d of calle.dir) { const k = Math.floor(d.x / 40) * 1024 + Math.floor(d.z / 40); let l = GD.get(k); if (!l) GD.set(k, l = []); l.push(d); }
  M.direccion = (x, z) => { let b = 62, o = null; const a = Math.floor(x / 40), c = Math.floor(z / 40); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (const d of GD.get((a + i) * 1024 + c + j) || []) { const l = Math.hypot(d.x - x, d.z - z); if (l < b) { b = l; o = d; } } return o ? { via: m.vias[o.v], n: String(o.n) } : null; };

  // ——— cuadro ———
  M.paso = (dt, foco) => {
    M.foco = foco; M.t += dt; U.uT.value = M.t; if (M.meta !== null && Math.abs(M.meta - M.sol) > .004) { M._c = (M._c || 0) + dt; if (M._c > .28) { const p = Math.min(M._c * .05, Math.abs(M.meta - M.sol)); M.sol += Math.sign(M.meta - M.sol) * p; M._c = 0; cielo.poner(M.sol); } }
    U.uSolOn.value = cielo.sol.castShadow ? 1 : 0;
    cielo.paso(cam, foco); if (cielo.sol.castShadow) { const s = cielo.sol; s.updateMatrixWorld(); s.shadow.updateMatrices(s); U.uSolM.value.multiplyMatrices(s.shadow.camera.projectionMatrix, s.shadow.camera.matrixWorldInverse); } bosque.paso(cam); carros.paso(cam, dt, false, M.jug); calle.paso(cam, M.H); sitios.paso(cam); llu.paso(cam); A.U.uT.value = M.t; if (A.U.uLluvia) A.U.uLluvia.value = U.uLluvia.value;
  };
  const hal = (i, b) => { let f = 1, q = 0; while (i) { f /= b; q += f * (i % b); i = i / b | 0; } return q; }, pv0 = new THREE.Matrix4(), dir0 = new THREE.Vector3(), ej = new THREE.Vector3();
  M.dibujar = (k = 0) => { // k: número de muestra de una imagen quieta (0 = cuadro normal)
    r.info.reset(); const w = M.W, h = M.H;
    if (!k) { const n = M.nj = ((M.nj || 0) + 1) % 32, jx = hal(n + 1, 2) - .5, jy = hal(n + 1, 3) - .5, pv = pv0.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); cam.setViewOffset(w, h, jx, jy, w, h); A.dibujar(esc, cam, 0, { jx, jy, n, pv }); cam.clearViewOffset(); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); return; } cam.setViewOffset(w, h, hal(k, 2) - .5, hal(k, 3) - .5, w, h); if (cielo.sol.castShadow) { dir0.copy(cielo.dir); const a = hal(k, 5) * 6.283, q = Math.sqrt(hal(k, 7)) * .0085; ej.set(Math.cos(a) * q, Math.sin(a * 1.7) * q, Math.sin(a) * q); cielo.dir.add(ej).normalize(); cielo.paso(cam, M.foco); const s = cielo.sol; s.updateMatrixWorld(); }
    A.dibujar(esc, cam, k); cam.clearViewOffset(); if (cielo.sol.castShadow) cielo.dir.copy(dir0);
  };
  return M;
}
