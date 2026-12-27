// Visor del contexto: plano de entrada, vuelo, recorrido a pie, vistas, sol por fecha y hora e imagen en alta calidad.
import * as THREE from 'three';
import { crearMundo } from './mundo.js';
import { recursosGente, Huellas } from './gente.js';
import { Vida, CARAS } from './vida.js';
import { solEn } from './cielo.js';
import { LOD } from './piezas.js';
import { MEM } from './datos.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), lim = THREE.MathUtils.clamp, mez = THREE.MathUtils.lerp, V3 = THREE.Vector3, tactil = matchMedia('(pointer: coarse)').matches, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const leer = k => { try { return localStorage.getItem(k); } catch { return null; } }, escribir = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
// Si la vez pasada el navegador cerró la página a medio cargar (le faltó memoria), esta vez se abre la versión mínima.
const fallos = +leer('unicentro-abriendo') || 0; MEM.minimo = Q.has('min') || (tactil && fallos > 0); escribir('unicentro-abriendo', fallos + 1); const abierta = () => escribir('unicentro-abriendo', 0); addEventListener('pagehide', abierta);
const pedida = MEM.minimo ? 0 : Q.get('cal') ?? leer('aguacero-calidad'), CAL = pedida !== null && pedida !== '' ? lim(+pedida, 0, 2) : tactil ? 0 : (navigator.hardwareConcurrency || 4) < 6 || (navigator.deviceMemory || 8) < 6 ? 1 : 2;

// ——— vistas: nombre, ojo (x, z, alto), mira (x, z, alto) ———
const VISTAS = [
  ['Plazoleta', -245.5, -296.5, 1.65, -226, -314.5, 5.2], ['Fachada', -226, -287, 1.65, -243, -311, 8], ['Andén de la 127', -226, -289.6, 1.65, -300, -297, 5], ['Torre', -168, -262, 1.8, -201, -309, 12], ['Desde el aire', -196, -196, 72, -248, -330, 6],
  ['Canal', -338, -275.1, 4.3, -290, -270, 2.3], ['15 con 127, sur', -172, -266, 1.8, -212, -231, 12], ['15 con 127, oriente', -160, -268, 1.7, -122, -297, 5], ['Unicentro', -136, -92, 1.7, -78, -150, 6], ['Barrio', 40, 120, 210, -200, -250, 0], ['Planta', -245, -335, 235, -245, -335.5, 0],
];

// ——— plano de localización mientras carga ———
const L = $('lineas'); let plano = null, avance = 0, dib = 0; const ESC = () => Math.max(innerWidth / 640, innerHeight / 400);
function dibujarPlano() {
  if (!plano) return; const r = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight, s = ESC() / 2, g = L.getContext('2d'); if (L.width !== Math.round(w * r)) { L.width = Math.round(w * r); L.height = Math.round(h * r); } g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); g.translate(w * .5, h * .46); g.lineJoin = 'round';
  const tr = (P, c) => { g.moveTo(P[0] * s, P[1] * s); for (let i = 2; i < P.length; i += 2) g.lineTo(P[i] * s, P[i + 1] * s); if (c) g.closePath(); };
  g.lineWidth = 1; g.strokeStyle = '#a9b4b9'; g.beginPath(); for (const k of plano.k) tr(k); g.globalAlpha = Math.min(1, dib * 4); g.stroke(); g.globalAlpha = 1;
  const n = plano.b.length * Math.min(1, dib * 1.05); g.fillStyle = '#20272a'; g.strokeStyle = '#20272a'; g.lineWidth = .9; g.beginPath(); for (let i = 0; i < n; i++) if (!plano.b[i][0]) tr(plano.b[i][1], 1); g.globalAlpha = .1; g.fill(); g.globalAlpha = .75; g.stroke(); g.globalAlpha = 1;
  g.fillStyle = '#b3246f'; g.beginPath(); for (const b of plano.b) if (b[0]) b.slice(1).forEach(p => tr(p, 1)); g.fill('evenodd');
  g.fillStyle = '#4c585d'; g.font = `600 ${Math.max(11, 6.2 * s * 2)}px Archivo, sans-serif`; const et = (t, x, z, a) => { g.save(); g.translate(x * 2 * s, z * 2 * s); g.rotate(a); g.fillText(t, 0, 0); g.restore(); }; et('Calle 127', 95, 23, .06); et('Carrera 15', 49, 140, -1.53); et('Unicentro', 140, 170, 0);
}
fetch('z/34/planta.json').then(r => r.json()).then(p => { plano = p; const t0 = performance.now(); (function paso(t) { if ($('plano').classList.contains('va')) return; const q = Math.min(1, avance * 1.15 + .12); dib += (Math.min(q, (t - t0) / 1800) - dib) * .12; dibujarPlano(); requestAnimationFrame(paso); })(t0); }).catch(() => {});
addEventListener('resize', dibujarPlano);

let relA; const aviso = (t, ms = 2400) => { const e = $('aviso'); e.textContent = t; e.classList.add('va'); clearTimeout(relA); relA = setTimeout(() => e.classList.remove('va'), ms); };

// ——— cámara: en vuelo gira alrededor de un punto; a pie gira sobre los ojos ———
let M, vida, modo = 'vuelo', vuela = null, activa = -1, fijo = 0, foto = 0, ultima = '', gente = !Q.has('sola') && !MEM.minimo; const O = 1.65;
const C = { t: new V3(-250, 5, -318), d: 120, yaw: 0, inc: .5, p: new V3(), fov: 45 }, K = { t: new V3(), d: 120, yaw: 0, inc: .5, p: new V3(), fov: 45 }, ojo = new V3(), tmp = new V3(), foco = new V3();
const dirDe = (y, i, o) => o.set(Math.sin(y) * Math.cos(i), Math.sin(i), Math.cos(y) * Math.cos(i)), suave = x => x * x * x * (x * (x * 6 - 15) + 10);
const aCam = (s, o) => modo === 'pie' ? o.copy(s.p) : dirDe(s.yaw, s.inc, o).multiplyScalar(s.d).add(s.t);
function desde(e, t) { const v = tmp.copy(e).sub(t), d = v.length(); return { d, yaw: Math.atan2(v.x, v.z), inc: Math.asin(lim(v.y / d, -1, 1)) }; }
function fijarModo(m, sinAviso) {
  if (m === modo) return; aCam(C, ojo); if (m === 'pie') { const x = lim(ojo.x, -590, 590), z = lim(ojo.z, -590, 590), q = M.hueco(ojo.y - M.altura(x, z) > 6 ? C.t.x : x, ojo.y - M.altura(x, z) > 6 ? C.t.z : z, .35); C.p.set(q.x, M.altura(q.x, q.z) + O, q.z); C.inc = lim(C.inc, -.35, .35) * .3; } else { const f = dirDe(C.yaw, C.inc, tmp).clone().negate(); C.d = 16; C.t.copy(ojo).addScaledVector(f, 16); C.t.y = Math.max(C.t.y, M.altura(C.t.x, C.t.z)); C.inc = Math.max(.08, C.inc); }
  modo = m; for (const k of ['t', 'p']) K[k].copy(C[k]); for (const k of ['d', 'yaw', 'inc']) K[k] = C[k]; for (const b of document.querySelectorAll('[data-modo]')) b.setAttribute('aria-pressed', b.dataset.modo === m); $('palanca').hidden = !(tactil && m === 'pie'); fijo = 0; if (!sinAviso && m === 'pie' && !tactil) aviso('W A S D o flechas para caminar, arrastre para mirar');
}
function irA(i, dur = 2.4) {
  const [, ex, ez, eh, tx, tz, th] = VISTAS[i], b = { e: new V3(ex, M.altura(ex, ez) + eh, ez), t: new V3(tx, M.altura(tx, tz) + th, tz), pie: eh < 3 }; aCam(C, ojo); const f = modo === 'pie' ? dirDe(C.yaw, C.inc, tmp).negate().multiplyScalar(18).add(ojo).clone() : C.t.clone(), l = Math.hypot(b.e.x - ojo.x, b.e.z - ojo.z);
  vuela = { a: { e: ojo.clone(), t: f }, b, s: 0, dur: quieto ? .01 : dur + Math.min(2.2, l / 160), alza: l > 26 ? Math.min(70, 8 + l * .22) : 0, i }; activa = i; marcar(); if (modo === 'pie') { modo = 'vuelo'; $('palanca').hidden = true; }
}
const marcar = () => [...$('vistas').children].forEach((b, i) => b.setAttribute('aria-current', i === activa));
function camara(dt) {
  const c = M.cam; let f = 45;
  if (vuela) {
    vuela.s = Math.min(1, vuela.s + dt / vuela.dur); const { a, b } = vuela; let k = suave(vuela.s); if (vuela.baja) { const h0 = a.e.y - b.e.y + 16, w = vuela.s, q = w * w * (3 - 2 * w); k = (h0 - h0 * Math.pow(16 / h0, q)) / (h0 - 16); } ojo.lerpVectors(a.e, b.e, k); ojo.y += vuela.alza * 4 * k * (1 - k); tmp.lerpVectors(a.t, b.t, vuela.baja ? k : suave(Math.min(1, vuela.s * 1.12))); ojo.y = Math.max(ojo.y, M.altura(ojo.x, ojo.z) + .4); c.position.copy(ojo); c.up.set(0, 1, 0); if (Math.hypot(ojo.x - tmp.x, ojo.z - tmp.z) < 2) c.up.set(0, Math.max(.001, Math.hypot(ojo.x - tmp.x, ojo.z - tmp.z) / 2), -1).normalize(); c.lookAt(tmp); f = mez(c.fov, b.pie ? 58 : 45, k); foco.copy(tmp);
    if (vuela.s >= 1) { const q = desde(b.e, b.t); C.t.copy(b.t); Object.assign(C, q); C.p.copy(b.e); modo = b.pie ? 'pie' : 'vuelo'; K.t.copy(C.t); K.p.copy(C.p); Object.assign(K, q); vuela = null; for (const x of document.querySelectorAll('[data-modo]')) x.setAttribute('aria-pressed', x.dataset.modo === modo); $('palanca').hidden = !(tactil && modo === 'pie'); }
  } else {
    const k = 1 - Math.exp(-dt * 11); K.t.lerp(C.t, k); K.d *= Math.pow(C.d / K.d, k); K.yaw += (C.yaw - K.yaw) * k; K.inc += (C.inc - K.inc) * k; K.p.lerp(C.p, 1 - Math.exp(-dt * 16)); aCam(K, ojo); if (modo !== 'pie') ojo.y = Math.max(ojo.y, M.altura(ojo.x, ojo.z) + .35); c.position.copy(ojo); const n = dirDe(K.yaw, K.inc, tmp); c.up.set(0, 1, 0); if (K.inc > 1.5) c.up.set(-Math.sin(K.yaw), 0, -Math.cos(K.yaw)); c.lookAt(ojo.x - n.x, ojo.y - n.y, ojo.z - n.z); f = modo === 'pie' ? 58 : 45; if (modo === 'pie') foco.copy(ojo); else foco.copy(K.t);
  }
  if (innerWidth < innerHeight) f = Math.min(72, f * 1.28); if (Math.abs(c.fov - f) > .05) { c.fov = vuela ? f : mez(c.fov, f, Math.min(1, dt * 5)); c.updateProjectionMatrix(); } c.updateMatrixWorld(); const d = c.position.distanceTo(foco); LOD.f = lim(29 / Math.tan(c.fov * Math.PI / 360) / 53 * (foto ? 1.5 : 1), .8, 2.4);
  M.cielo.alcance(modo === 'pie' && !vuela ? 75 : lim(d * .95, 60, 330), [1024, 2048, 4096][CAL]);
}
// ——— teclado, ratón y dedos ———
const teclas = new Set(), palo = { x: 0, y: 0, id: null };
addEventListener('keydown', e => { if (e.target.closest?.('select,input,#mas')) return; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); teclas.add(e.code); fijo = 0; if (e.code === 'Escape') masVer(false); if (e.code === 'KeyH') document.body.classList.toggle('limpio'); }); addEventListener('keyup', e => teclas.delete(e.code)); addEventListener('blur', () => teclas.clear());
function mover(dt) {
  const k = (...c) => c.some(x => teclas.has(x)) ? 1 : 0; let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + palo.x, z = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + palo.y; const l = Math.hypot(x, z); if (l < .02 && modo === 'vuelo' && !k('KeyQ', 'KeyE')) return; if (l > 1) { x /= l; z /= l; } activa = -1; fijo = 0; const s = Math.sin(C.yaw), c = Math.cos(C.yaw), dx = x * c + z * s, dz = z * c - x * s;
  if (modo === 'pie') { if (l > .02) { const v = (k('ShiftLeft', 'ShiftRight') ? 7.5 : 3) * dt, a = { x: C.p.x, z: C.p.z }; C.p.x += dx * v; C.p.z += dz * v; M.chocar(C.p, .32, a); marcar(); } C.p.y = M.altura(C.p.x, C.p.z) + O; } else { const v = C.d * .7 * dt; C.t.x = lim(C.t.x + dx * v, -580, 580); C.t.z = lim(C.t.z + dz * v, -580, 580); C.t.y += (k('KeyE') - k('KeyQ')) * v * .6; marcar(); }
}
const el = $('vista'), D = new Map(); let gest = null; el.addEventListener('contextmenu', e => e.preventDefault());
const giro = (dx, dy) => { const q = modo === 'pie' ? -.0032 : .0052; C.yaw -= dx * (modo === 'pie' ? .0032 : .0052) * (modo === 'pie' ? -1 : 1) * (modo === 'pie' ? -1 : 1); C.inc = lim(C.inc - dy * -Math.abs(q) * (modo === 'pie' ? .9 : 1), modo === 'pie' ? -1.3 : -.05, modo === 'pie' ? 1.2 : 1.553); }, corre = (dx, dy) => { const q = 2 * C.d * Math.tan(M.cam.fov * Math.PI / 360) / innerHeight, s = Math.sin(C.yaw), c = Math.cos(C.yaw), fy = dy / Math.max(.28, Math.sin(Math.max(.05, C.inc))); C.t.x = lim(C.t.x - (dx * c + fy * s) * q, -580, 580); C.t.z = lim(C.t.z - (fy * c - dx * s) * q, -580, 580); }, acerca = (f, x, y) => { if (modo === 'pie') { const n = dirDe(C.yaw, 0, tmp), a = { x: C.p.x, z: C.p.z }, l = lim(-Math.log(f) * 14, -6, 6), m = Math.ceil(Math.abs(l) / .25); for (let i = 0; i < m; i++) { C.p.x -= n.x * l / m; C.p.z -= n.z * l / m; M.chocar(C.p, .32, a); a.x = C.p.x; a.z = C.p.z; } C.p.y = M.altura(C.p.x, C.p.z) + O; return; } const p = f < 1 && x !== undefined ? puntoEn(x, y) : null; C.d = lim(C.d * f, 3, 900); if (p) C.t.lerp(p, (1 - f) * .9); };
let pc = null; const puntoEn = (x, y) => { if (pc && performance.now() - pc.t < 350) { pc.t = performance.now(); return pc.p; } const p = M.A.punto(x / innerWidth, 1 - y / innerHeight, M.cam); pc = { p, t: performance.now() }; return p; };
el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); D.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); gest = null; if (vuela && vuela.s > .1) vuela = saltar(); });
function saltar() { const q = desde(M.cam.position, foco); modo = 'vuelo'; C.t.copy(foco); Object.assign(C, q); C.inc = Math.max(.02, C.inc); K.t.copy(C.t); Object.assign(K, { d: C.d, yaw: C.yaw, inc: C.inc }); return null; }
el.addEventListener('pointermove', e => { const p = D.get(e.pointerId); if (!p || !M) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (D.size === 1) { activa = -1; if ((p.b === 2 || p.b === 1 || e.shiftKey) && modo === 'vuelo') corre(dx, dy); else giro(dx, dy); if (Math.abs(dx) + Math.abs(dy) > 1) marcar(); } p.x = e.clientX; p.y = e.clientY; if (D.size === 2) { const [a, b] = [...D.values()], g = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, l: Math.hypot(a.x - b.x, a.y - b.y) }; if (gest) { if (modo === 'vuelo') corre(g.x - gest.x, g.y - gest.y); acerca(lim(gest.l / Math.max(20, g.l), .8, 1.25)); activa = -1; marcar(); } gest = g; } fijo = 0; });
const suelta = e => { D.delete(e.pointerId); gest = null; }; el.addEventListener('pointerup', suelta); el.addEventListener('pointercancel', suelta);
el.addEventListener('wheel', e => { e.preventDefault(); if (!M || vuela) return; fijo = 0; activa = -1; marcar(); if (e.ctrlKey || Math.abs(e.deltaY) > 0) acerca(Math.exp(lim(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * (e.ctrlKey ? .008 : .0014)), e.clientX, e.clientY); }, { passive: false });
el.addEventListener('dblclick', e => { if (!M || vuela) return; const p = puntoEn(e.clientX, e.clientY); if (!p) return; aCam(C, ojo); const d = lim(ojo.distanceTo(p) * .42, 7, 160), n = desde(ojo, p), t = p.clone(); if (modo === 'pie') { const q = M.hueco(p.x, p.z, .35), g = new V3(q.x, M.altura(q.x, q.z) + O, q.z); const f = dirDe(C.yaw, C.inc, tmp).clone().negate(); vuela = { a: { e: ojo.clone(), t: ojo.clone().addScaledVector(f, 14) }, b: { e: g, t: g.clone().addScaledVector(f, 14), pie: true }, s: 0, dur: quieto ? .01 : 1.5, alza: 0 }; } else vuela = { a: { e: ojo.clone(), t: C.t.clone() }, b: { e: dirDe(n.yaw, Math.max(.16, n.inc), new V3()).multiplyScalar(d).add(t), t, pie: false }, s: 0, dur: quieto ? .01 : 1.5, alza: 0 }; activa = -1; marcar(); });
const pe = $('palanca'), pone = e => { const r = pe.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 42, y = (e.clientY - r.top - r.height / 2) / 42; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } palo.x = x; palo.y = y; pe.firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; };
pe.addEventListener('pointerdown', e => { palo.id = e.pointerId; pe.setPointerCapture(e.pointerId); pone(e); }); pe.addEventListener('pointermove', e => e.pointerId === palo.id && pone(e)); for (const v of ['pointerup', 'pointercancel']) pe.addEventListener(v, () => { palo.id = null; palo.x = palo.y = 0; pe.firstElementChild.style.transform = ''; });

// ——— sol ———
const arco = $('arco'), fechaDe = () => { const v = $('fecha').value, h = new Date(); if (v === 'hoy') return h; const [m, d] = v.split('-'); return new Date(h.getFullYear(), +m, +d); };
function dibujarArco() {
  const g = arco.getContext('2d'), w = 520, h = 190, X = t => 10 + (t - 5.5) / 14 * (w - 20), Y = e => 146 - Math.max(-14, e) * 1.42, f = fechaDe(), t = +$('hora').value; g.clearRect(0, 0, w, h); g.lineWidth = 2; g.strokeStyle = '#20272a40'; g.beginPath(); g.moveTo(10, Y(0)); g.lineTo(w - 10, Y(0)); g.stroke(); g.fillStyle = '#56636a'; g.font = '500 21px Archivo, sans-serif'; g.textAlign = 'center'; for (const q of [6, 9, 12, 15, 18]) { g.fillRect(X(q) - 1, Y(0) - 5, 2, 10); g.fillText(q, X(q), 184); }
  g.lineWidth = 5; g.lineCap = 'round'; let on = false; g.strokeStyle = '#f2a413'; g.beginPath(); for (let q = 5.5; q <= 19.5; q += .1) { const e = solEn(f, q).el; if (e < 0) { on = false; continue; } on ? g.lineTo(X(q), Y(e)) : g.moveTo(X(q), Y(e)); on = true; } g.stroke(); const e = solEn(f, t).el; g.beginPath(); g.arc(X(t), Y(e), 15, 0, 7); g.fillStyle = e > -1 ? '#f2a413' : '#5b6b85'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); const mi = Math.round(t * 60); $('reloj').textContent = `${mi / 60 | 0}:${String(mi % 60).padStart(2, '0')}`; $('hora').setAttribute('aria-valuetext', `${$('reloj').textContent}, sol a ${Math.round(e)} grados`);
}
let relS = 0; const ponerSol = ya => { dibujarArco(); fijo = 0; const f = () => { relS = 0; M.hora(+$('hora').value, fechaDe()); }; if (ya) f(); else if (!relS) relS = setTimeout(f, 45); }; $('hora').addEventListener('input', () => ponerSol()); $('fecha').addEventListener('change', () => ponerSol(true));

// ——— botones ———
const masVer = v => { $('mas').hidden = !v; $('bMas').setAttribute('aria-expanded', v); }; $('bMas').onclick = () => masVer($('mas').hidden); $('cerrar').onclick = () => { masVer(false); $('bMas').focus(); };
for (const b of document.querySelectorAll('[data-modo]')) b.onclick = () => { vuela = null; fijarModo(b.dataset.modo); activa = -1; marcar(); };
const verGente = v => { gente = v; $('bGente').setAttribute('aria-pressed', v); vida.ver(v); M.carros.quieto = !v; fijo = 0; }; $('bGente').onclick = () => { verGente(!gente); aviso(gente ? 'Con gente y tráfico' : 'Sin gente ni tráfico: quieta, la imagen se afina sola'); };
for (const b of document.querySelectorAll('[data-clima]')) b.onclick = () => { M.clima(+b.dataset.clima); fijo = 0; for (const o of document.querySelectorAll('[data-clima]')) o.setAttribute('aria-pressed', o === b); };
for (const b of document.querySelectorAll('[data-cal]')) { b.setAttribute('aria-pressed', +b.dataset.cal === CAL); b.onclick = () => { escribir('aguacero-calidad', b.dataset.cal); location.reload(); }; }
$('bFoto').onclick = () => { if (foto || vuela) return; const w = Math.min(MEM.minimo ? 1200 : [1600, 2560, 3200][CAL], M.r.capabilities.maxTextureSize / 2); foto = 1; M.fotando = true; M.razonAntes = M.razon; M.razon = Math.max(M.razon, w / Math.max(innerWidth, innerHeight * 1.2)); M.medida(); aviso('Preparando la imagen…', 60000); };
let bajando = false; function bajarFoto() { bajando = true; M.r.domElement.toBlob(b => { bajando = false; if (!b) { foto = 0; M.fotando = false; M.razon = M.razonAntes; M.medida(); return aviso('No se pudo guardar la imagen en este equipo'); } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `intercontinental-${$('reloj').textContent.replace(':', 'h')}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); foto = 0; M.fotando = false; M.razon = M.razonAntes; M.medida(); aviso('Imagen guardada en sus descargas'); }, 'image/jpeg', .93); }

// ——— ciclo ———
let antes = 0, relD = 0, calma = 0;
const refrescar = () => { camara(0); M.bosque.u[0] = M.calle.u[0] = M.sitios.u[0] = M.carros.u[0] = 1e9; M.paso(0, foco); M.dibujar(); };
const posar = i => { irA(i); vuela.s = 1; vuela.alza = 0; camara(0); };
// Antes de quitar el plano se dibuja a escondidas lo que se va a ver: así la tarjeta gráfica ya tiene materiales y piezas cuando empieza la bajada.
// Devuelve si el equipo alcanza a bajar volando con fluidez; si no, se entra directo a la plazoleta.
async function calentar(i, arriba) {
  if (CAL === 0) { M.aligerar(); posar(i); refrescar(); activa = i; marcar(); return false; } // celular: directo a la plazoleta, sin gastar memoria en lo que no se ve
  const g = M.r.getContext(), px = new Uint8Array(4), resp = () => new Promise(f => setTimeout(f)), t0 = performance.now(), dib = () => { const t = performance.now(); refrescar(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return performance.now() - t; };
  posar(i); M.paso(0, foco); await Promise.race([M.r.compileAsync(M.esc, M.cam).catch(() => {}), new Promise(f => setTimeout(f, 5000))]);
  dib(); await resp(); let ms = Math.min(dib(), dib()); if (ms > 19) { M.razon = Math.max(M.razonMin, M.razon * Math.max(.6, Math.sqrt(16 / ms))); M.medida(); dib(); await resp(); ms = Math.min(dib(), dib()); }
  const vuelo = ms < 34 && !quieto;
  if (vuelo) { arriba(); irA(i); vuela.baja = 1; for (const s of [.97, .9, .82, .74, .66, .62, .58, .55, .52, .48, .42, .33, .22, .1, 0]) { vuela.s = s; dib(); await resp(); } vuela = null; }
  for (let j = 0; j < VISTAS.length && performance.now() - t0 < 6500; j++) if (j !== i) { posar(j); dib(); await resp(); } // y las demás vistas, si hay tiempo
  if (vuelo) arriba(); else posar(i); vuela = null; activa = vuelo ? -1 : i; marcar(); refrescar(); return vuelo;
}
function cuadro(ms) {
  requestAnimationFrame(cuadro); const cru = (ms - antes) / 1000, dt = Math.min(.05, cru); antes = ms; if (document.visibilityState !== 'visible') return;
  if (bajando) return; if (foto) { if (foto === 1) { M.huellas.limpiar(); camara(0); M.bosque.u[0] = M.calle.u[0] = M.sitios.u[0] = 1e9; M.carros.u[0] = 1e9; M.paso(0, foco); vida.paso(0, foco, null, 78); M.huellas.listo(); } M.dibujar(foto); if (++foto > [16, 24, 40][CAL] + 1) bajarFoto(); return; }
  if (!vuela && ms > calma) M.fluidez(cru); const antesX = M.cam.position.x + M.cam.position.y * 3 + M.cam.position.z * 7 + K.yaw * 50 + K.inc * 50; if (!vuela) mover(dt); camara(dt); const mv = Math.abs(M.cam.position.x + M.cam.position.y * 3 + M.cam.position.z * 7 + K.yaw * 50 + K.inc * 50 - antesX) > .002;
  if (mv || gente || vuela || Math.abs((M.meta ?? M.sol) - M.sol) > .004 || M.sol < .98) fijo = 0; else fijo++;
  if (fijo > 160) return; M.jug = modo === 'pie' && !vuela ? K.p : null; { M.huellas.limpiar(); vida.paso(dt, foco, M.jug, modo === 'pie' ? 78 : 95); M.huellas.listo(); M.paso(dt, foco); M.dibujar(); }
  if ((relD -= dt) < 0) { relD = .4; const alto = M.cam.position.y - M.altura(M.cam.position.x, M.cam.position.z), d = alto < 25 ? M.direccion(M.cam.position.x, M.cam.position.z) : null, t = d ? `${d.via} # ${d.n.replace(/^#\s*/, '')}` : 'Calle 127 con carrera 15, Bogotá'; if (t !== ultima) $('lugar').textContent = ultima = t; }
}

try {
  M = await crearMundo(el, CAL, (f, t) => { avance = f; $('barra').style.transform = `scaleX(${f})`; if (t) $('paso').textContent = t; }, MEM.minimo ? [] : [() => recursosGente([...CARAS.slice(0, CAL ? 99 : 6), 'Bird_Sparrow_01'])]);
  el.addEventListener('webglcontextlost', e => { e.preventDefault(); $('plano').hidden = false; $('plano').classList.remove('va'); $('paso').textContent = 'El celular se quedó sin memoria gráfica.'; $('otra').textContent = 'Abrir versión liviana'; $('otra').hidden = false; $('otra').onclick = () => { escribir('unicentro-abriendo', 1); removeEventListener('pagehide', abierta); location.reload(); }; });
  M.huellas = new Huellas(M.esc, 96); vida = new Vida(M, MEM.minimo ? 0 : [6, 11, 18][CAL], MEM.minimo ? [] : [[-322, -56, [3, 5, 8][CAL]], [-258, -371, [2, 3, 5][CAL]]]); M.clima(1, true); if (Q.has('h')) $('hora').value = Q.get('h'); else { const h = new Date().getHours(); if (h < 6 || h > 17) $('hora').value = 9.5; } M.hora(+$('hora').value, fechaDe()); dibujarArco(); document.fonts?.ready.then(dibujarArco);
  VISTAS.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => irA(i); $('vistas').append(b); }); verGente(gente);
  // arranca mirando hacia abajo, a la misma escala del plano dibujado, y baja a la plazoleta
  const arriba = () => { const [cx, cz] = [-215, -275], hh = innerHeight / (2 * ESC() * Math.tan(22.5 * Math.PI / 180)), dz = innerHeight * .04 / ESC(); vuela = null; modo = 'vuelo'; C.t.set(cx, M.altura(cx, cz), cz + dz); C.d = hh; C.yaw = 0; C.inc = 1.5533; Object.assign(K, { d: hh, yaw: 0, inc: C.inc }); K.t.copy(C.t); }, ini = Q.has('v') ? lim(+Q.get('v'), 0, VISTAS.length - 1) : 0; arriba();
  $('paso').textContent = 'Encendiendo la luz'; await new Promise(f => setTimeout(f, 30)); const vuelo = Q.has('frio') ? true : await calentar(ini, arriba);
  window.__visor = { arriba, M, C, K, irA, vida, VISTAS, ponerSol, camara, foco, LOD, modo: () => modo, vuela: () => vuela, fijo: () => fijo, gente: verGente, poner(e, t) { vuela = null; const q = desde(e, t); modo = 'vuelo'; C.t.copy(t); Object.assign(C, q); K.t.copy(t); Object.assign(K, q); fijo = 0; }, cuadro: refrescar };
  requestAnimationFrame(t => { antes = t; cuadro(t); requestAnimationFrame(() => { $('barra').style.transform = 'scaleX(1)'; $('plano').classList.add('va'); for (const i of ['rotulo', 'modo', 'lado', 'sol', 'vistas']) $(i).hidden = false; setTimeout(() => { $('plano').hidden = true; }, 1900); setTimeout(abierta, 12000); if (MEM.minimo) aviso('Versión liviana: la anterior no cupo en este celular', 5000); calma = performance.now() + 9000; if (vuelo) setTimeout(() => { if (activa < 0 && !vuela) { if (Q.has('v')) posar(ini); else { irA(ini); vuela.baja = 1; vuela.dur = 6.4; } } }, Q.has('v') ? 0 : 1150); }); });
} catch (e) { console.error(e); $('paso').textContent = /WebGL|context/i.test(e.message) ? 'Este equipo no pudo abrir gráficos 3D (WebGL 2). Pruebe en otro navegador.' : 'No se pudo cargar. Revise la conexión y vuelva a intentar.'; $('otra').hidden = false; $('otra').onclick = () => location.reload(); }
