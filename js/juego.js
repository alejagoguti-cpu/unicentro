// Aguacero — Unicentro: partida, personaje, cámara, controles, tablero y ciclo.
import * as THREE from 'three';
import { crearMundo, clase, via, edificado } from './mundo.js';
import { recursosGente, Actor, Huellas, paraguas, bici, paloma } from './gente.js';
import { Espantos, dist, hacia, difa, gira } from './espantos.js';
import { Historia, LUG } from './historia.js';
import { iniciarAudio, son, silenciar, tensar, ambiente } from './audio.js';
import { U } from './luz.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), lim = THREE.MathUtils.clamp, mez = THREE.MathUtils.lerp, tactil = matchMedia('(pointer: coarse)').matches, V = (x, z) => new THREE.Vector3(x, 0, z);

// ——— calidad ———
const leer = k => { try { return localStorage.getItem(k); } catch { return null; } }, escribir = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const pedida = Q.get('cal') ?? leer('aguacero-calidad'), CAL = pedida !== null && pedida !== '' ? lim(+pedida, 0, 2) : tactil ? 0 : (navigator.hardwareConcurrency || 4) < 6 || (navigator.deviceMemory || 8) < 6 ? 1 : 2;

// ——— partida ———
const GUARDA = 'aguacero-v3', nueva = () => ({ etapa: 0, plata: 0, agua: 3, maxAgua: 3, maxVida: 100, golpe: 0, escudo: 0, tiene: {}, visto: {}, bombillas: [], casa: 'marquesina', pos: null, hotel: 0, gano: false });
function leerPartida() {
  try {
    const s = JSON.parse(leer(GUARDA)); if (s) return s; const v = JSON.parse(leer('aguacero-v2') || leer('aguacero-v1')); if (!v) return null; // partida vieja (La Candelaria): se conserva lo comprado y la plata, la historia empieza en Unicentro
    const t = {}; for (const [a, b] of [['ruana', 'ruana'], ['punta', 'punta'], ['termo', 'termo'], ['chaleco', 'chaqueta']]) if (v.got?.[a]) t[b] = 1; return { ...nueva(), plata: v.coins || 0, maxVida: v.maxHp || 100, golpe: v.dmg || 0, escudo: v.armor || 0, maxAgua: v.maxPotions || 3, agua: v.maxPotions || 3, tiene: t };
  } catch { return null; }
}

let M, E, H, S = nueva(), empezo = false, pausa = false, mapa = false, hablando = null, dialogo = false, fundiendo = false, yaw = 0, incl = .16, salta = true, camD = 4, paseo = Q.has('paseo');
const J = { p: V(0, 0), y: 0, cara: 0, hp: 100, st: 100, ac: null, t: 0, inv: 0, cd: 0, v: 0, dio: new Set(), cubre: false, bici: false, f: 0, pie: 0 }, G = { J, get S() { return S; }, get E() { return E; }, get hablando() { return hablando; } };
const guardar = G.guardar = () => { if (!empezo) return; S.pos = [+J.p.x.toFixed(1), +J.p.z.toFixed(1)]; escribir(GUARDA, JSON.stringify(S)); };

// ——— avisos y diálogos ———
let relA; const aviso = G.aviso = (t, ms = 2600) => { const e = $('aviso'); e.textContent = t; e.classList.add('va'); clearTimeout(relA); relA = setTimeout(() => e.classList.remove('va'), ms); };
G.decir = (quien, pag, ops) => {
  dialogo = true; teclas.clear(); document.body.classList.add('hablando'); $('dialogo').hidden = false; $('quien').textContent = quien; let i = 0;
  const ver = () => { $('linea').textContent = pag[i]; const fin = i === pag.length - 1, L = fin ? ops || [['Listo', null]] : [['Seguir', () => { i++; ver(); }]]; $('opciones').replaceChildren(...L.map(([t, f, no]) => { const b = document.createElement('button'); b.textContent = t; b.disabled = !!no; b.onclick = () => { son('habla'); if (!fin) return f(); cerrar(); f?.(); }; return b; })); $('opciones').querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); }; ver();
};
const cerrar = () => { dialogo = false; hablando = null; $('dialogo').hidden = true; document.body.classList.remove('hablando'); document.activeElement?.blur(); guardar(); };
G.habla = n => { hablando = n; J.bici = false; J.cara = hacia(J.p, n.p); };
G.fundir = f => { $('telon').classList.add('va'); fundiendo = true; setTimeout(async () => { await f(); setTimeout(() => { $('telon').classList.remove('va'); fundiendo = false; }, 250); }, 600); };
G.llevar = p => { J.p.set(p.x, 0, p.z); J.y = M.altura(p.x, p.z); J.ac = null; J.bici = false; J.v = 0; salta = true; };

// ——— controles ———
const teclas = new Set(), TEC = { KeyJ: 'golpe', KeyK: 'fuerte', Space: 'esquiva', KeyE: 'chiflar', KeyQ: 'agua', KeyF: 'usar', KeyB: 'bici', KeyM: 'mapa' };
addEventListener('keydown', e => { if (!empezo) return; if (e.code === 'Escape' && mapa) return accion('mapa'); if ((e.code === 'Escape' || e.code === 'KeyP') && !dialogo) return pausar(!pausa); if (dialogo || pausa) return; if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); teclas.add(e.code); if (!e.repeat && TEC[e.code]) accion(TEC[e.code]); });
addEventListener('keyup', e => teclas.delete(e.code)); addEventListener('blur', () => { teclas.clear(); tapaT = false; });
const L = $('juego'); let arr = null, tapaT = false; const palo = { x: 0, y: 0, id: null };
L.addEventListener('contextmenu', e => e.preventDefault()); L.addEventListener('pointerdown', e => { if (arr) return; arr = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0, b: e.button, r: e.pointerType === 'mouse' }; L.setPointerCapture(e.pointerId); });
L.addEventListener('pointermove', e => { if (!arr || e.pointerId !== arr.id) return; const dx = e.clientX - arr.x, dy = e.clientY - arr.y; arr.x = e.clientX; arr.y = e.clientY; arr.m += Math.abs(dx) + Math.abs(dy); const k = arr.r ? 1 : 1.35; yaw -= dx * .005 * k; incl = lim(incl + dy * .0038 * k, -.42, 1.2); });
const suelta = e => { if (!arr || e.pointerId !== arr.id) return; if (e.type === 'pointerup' && arr.r && arr.m < 6 && empezo && !dialogo && !pausa) accion(arr.b === 2 ? 'fuerte' : 'golpe'); arr = null; }; L.addEventListener('pointerup', suelta); L.addEventListener('pointercancel', suelta);
const pe = $('palanca'), mueve = e => { const r = pe.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } palo.x = x; palo.y = y; pe.firstElementChild.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
pe.addEventListener('pointerdown', e => { palo.id = e.pointerId; pe.setPointerCapture(e.pointerId); mueve(e); }); pe.addEventListener('pointermove', e => e.pointerId === palo.id && mueve(e)); for (const v of ['pointerup', 'pointercancel']) pe.addEventListener(v, () => { palo.id = null; palo.x = palo.y = 0; pe.firstElementChild.style.transform = ''; });
for (const b of $('botones').children) { b.addEventListener('pointerdown', e => { e.preventDefault(); if (b.dataset.a === 'tapar') { tapaT = true; b.setPointerCapture(e.pointerId); } else if (!dialogo && !pausa) accion(b.dataset.a); }); if (b.dataset.a === 'tapar') for (const v of ['pointerup', 'pointercancel']) b.addEventListener(v, () => (tapaT = false)); }
$('usar').onclick = () => accion('usar'); $('mapita').onclick = $('mapa').onclick = () => accion('mapa'); $('menu').onclick = () => empezo && pausar(true);

// ——— acciones ———
const MOV = { golpe: { dur: .46, en: .2, d: 14, st: 13, al: 1.9, arco: 1.25 }, fuerte: { dur: .9, en: .52, d: 34, st: 30, al: 2.2, arco: 1.4 }, esquiva: { dur: .42, st: 22 }, agua: { dur: .9, st: 0 } };
function accion(a) {
  if (dialogo || pausa || fundiendo || !empezo) return; if (a === 'mapa') { mapa = !mapa; $('mapa').hidden = !mapa; if (mapa) mapaGrande(); return; } if (mapa) return; if (a === 'usar') return H.cerca()?.f();
  if (a === 'bici') { if (!J.bici && E.amenaza()) return aviso('No con un espanto encima', 1400); J.bici = !J.bici; J.ac = null; return son('esquiva'); }
  if (a === 'chiflar') { if (J.cd > 0) return aviso('Todavía le falta aire para chiflar', 1200); J.cd = 12; son('chiflido'); E.onda(J.p, 8, '#ffe9b0', 0, .45); return E.marea(J.p, 8); }
  if (J.ac) return; const m = MOV[a]; if (!m) return; if (a === 'agua') { if (!S.agua) return aviso('No quedan aromáticas', 1200); if (J.hp >= S.maxVida) return aviso('Ya está como nuevo', 1200); } else if (J.st < m.st * .6) return;
  J.bici = false; J.st = Math.max(0, J.st - m.st); J.ac = a; J.t = 0; J.dio.clear();
  if (a === 'esquiva') { J.inv = .34; son('esquiva'); const d = rumbo(); if (d.lengthSq() > .05) J.cara = Math.atan2(d.x, d.z); } else if (a !== 'agua') { const e = E.L.filter(e => e.a && dist(e.p, J.p) < m.al + e.T.r + 1.2).sort((x, y) => dist(x.p, J.p) - dist(y.p, J.p))[0]; J.cara = e ? hacia(J.p, e.p) : rumbo().lengthSq() > .05 ? J.cara : yaw + Math.PI; son('aire'); }
}
const rv = new THREE.Vector3(); function rumbo() { const k = (...c) => (c.some(x => teclas.has(x)) ? 1 : 0); rv.set(palo.x + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), 0, palo.y + k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp')); if (rv.lengthSq() > 1) rv.normalize(); return rv.applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw); }
J.recibe = (d, de) => {
  if (J.inv > 0 || J.hp <= 0 || paseo) return; const f = de && Math.abs(difa(J.cara, hacia(J.p, de))) < 1.3; J.bici = false;
  if (J.cubre && f && J.st > 8) { J.st -= d * 1.2; son('tapa'); J.inv = .25; J.hp -= d * .08; } else { J.hp -= d * (1 - S.escudo); J.inv = .55; son('duele'); E.temblor = .3; M.A.U.uGolpe.value = 1; if (J.ac === 'agua') J.ac = null; }
  if (J.hp <= 0) { aviso('Se lo llevó el aguacero…', 2600); G.fundir(() => { G.llevar(H.junto(S.casa)); J.hp = S.maxVida; J.st = 100; S.agua = S.maxAgua; J.inv = 1.5; if (S.etapa === 3 && !S.gano) { S.etapa = 2.5; H.alinear(); M.clima(H.clima()); } G.poblar(); guardar(); }); }
};

// ——— espantos menores repartidos por el barrio ———
let nidos = []; function anidar() { let s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647, seg = [...H.gente.map(n => n.p), ...H.tintos.map(n => n.p)]; for (let i = 0; i < 9000 && nidos.length < 46; i++) { const x = (R() - .5) * 1120, z = (R() - .5) * 1120, c = clase(x, z); if (c < 5 || c > 10 && c !== 14 || c === 9 && R() < .5) continue; if (seg.some(q => Math.hypot(q.x - x, q.z - z) < 42) || nidos.some(q => Math.hypot(q[1] - x, q[2] - z) < 62) || !M.libre(x, z, .8)) continue; nidos.push([['sombra', 'perro', 'sombra2'][R() * 3 | 0], x, z]); } }
G.poblar = () => { E.vacia(); if (paseo) return; if (!S.gano && S.etapa >= 1) nidos.forEach(n => E.nace(...n)); H.jefes(); };

// ——— el personaje ———
const qz = new THREE.Quaternion(), dv = new THREE.Vector3(), AR = new THREE.Vector3(0, 1, 0), suave = x => x * x * (3 - 2 * x);
const empuna = (u, a, d, ab) => { u.visible = true; u.position.setFromMatrixPosition(a.h.R_Hand.matrixWorld); dv.set(...d).normalize().applyQuaternion(a.root.getWorldQuaternion(qz)); u.quaternion.setFromUnitVectors(AR, dv); u.userData.abrir(ab); }, cubrir = G.cubrir = (a, u) => { a.brazo('R', [-.26, -.80, .40], [.12, .70, .58]); empuna(u, a, [.10, 1, -.09], true); };
function andar(dt) {
  const q = rumbo(), a = J.a, v0 = { x: J.p.x, z: J.p.z }, peligro = E.amenaza(); J.inv = Math.max(0, J.inv - dt); J.cd = Math.max(0, J.cd - dt); J.cubre = (teclas.has('ShiftLeft') || teclas.has('ShiftRight') || tapaT) && !J.ac && J.st > 1; if (J.cubre) J.bici = false; let mx = J.ac ? 0 : J.cubre ? 1.9 : J.bici ? 11.5 : 5.2;
  if (J.ac) {
    J.t += dt; const m = MOV[J.ac]; if (J.ac === 'esquiva') { J.p.x += Math.sin(J.cara) * 10.5 * dt; J.p.z += Math.cos(J.cara) * 10.5 * dt; } else if (J.ac === 'agua') mx = 1.4;
    else if (J.t > m.en && J.t < m.en + .14) for (const e of [...E.L]) if (e.a && !J.dio.has(e) && dist(J.p, e.p) < m.al + e.T.r && Math.abs(difa(J.cara, hacia(J.p, e.p))) < m.arco) { J.dio.add(e); E.pega(e, m.d + S.golpe * (J.ac === 'fuerte' ? 2 : 1)); }
    if (J.t >= m.dur) { if (J.ac === 'agua') { S.agua--; J.hp = Math.min(S.maxVida, J.hp + S.maxVida * .5); son('cura'); } J.ac = null; }
  }
  const l = Math.min(1, q.length()), an = l > .05 ? Math.atan2(q.x, q.z) : J.cara; J.v = mez(J.v, mx * (l > .05 ? Math.max(.28, l) : 0), Math.min(1, dt * (J.bici ? 1.6 : 9)));
  if (l > .05 && mx) J.cara = J.cubre ? J.cara : gira(J.cara, an, dt * (J.bici ? 3.2 : 10)); if (J.cubre) { J.cara = gira(J.cara, yaw + Math.PI, dt * 8); J.p.x += q.x * J.v * dt; J.p.z += q.z * J.v * dt; } else if (!J.ac || J.ac === 'agua') { J.p.x += Math.sin(J.cara) * J.v * dt; J.p.z += Math.cos(J.cara) * J.v * dt; }
  if (!J.cubre && J.ac !== 'esquiva') J.st = Math.min(100, J.st + dt * (J.ac ? 6 : 26)); const n = Math.ceil(dist(J.p, v0) / .22) || 1, fx = J.p.x, fz = J.p.z, b = { ...v0 }; J.p.x = v0.x; J.p.z = v0.z; for (let i = 0; i < n; i++) { b.x = J.p.x; b.z = J.p.z; J.p.x += (fx - v0.x) / n; J.p.z += (fz - v0.z) / n; M.chocar(J.p, J.bici ? .42 : .33, b); }
  const real = dist(v0, J.p) / Math.max(dt, .001); if (J.bici && J.v > 4 && real < J.v * .4) J.v *= .5; J.y = mez(J.y, M.altura(J.p.x, J.p.z), Math.min(1, dt * 14));
  const r = a.root, vv = J.ac === 'esquiva' ? 5 : Math.min(J.v, real * 1.15 + .3); r.position.set(J.p.x, J.y, J.p.z); r.rotation.set(0, J.cara, 0, 'YXZ'); const k = J.ac ? J.t / MOV[J.ac].dur : 0; M.bici.visible = J.bici;
  if (J.bici) {
    J.f += J.v * dt * 1.15; a.poner('idle'); const f = .6, s = Math.sin(J.cara) * f, c = Math.cos(J.cara) * f, in_ = -Math.atan2(M.altura(J.p.x + s, J.p.z + c) - M.altura(J.p.x - s, J.p.z - c), 2 * f), la = lim(difa(J.cara, an), -1, 1) * -.17 * J.v / 12; J.in = mez(J.in || 0, in_, Math.min(1, dt * 9)); J.la = mez(J.la || 0, la, Math.min(1, dt * 7)); M.bici.position.copy(r.position); M.bici.rotation.set(J.in, J.cara, J.la, 'YXZ'); M.bici.ruedas.forEach(w => (w.rotation.x += J.v * dt / .34)); r.rotation.set(J.in, J.cara, J.la, 'YXZ'); a.paso(dt); r.position.y -= .02; a.modelo.position.set(0, .02, -.2); r.updateMatrixWorld(true); a.torcer('Spine', [1, 0, 0], .42);
    for (const [s_, o] of [['L', 0], ['R', Math.PI]]) { const g = J.f + o, x = s_ === 'L' ? .1 : -.1, pi = [x, .3 + Math.sin(g) * .15, .02 + Math.cos(g) * .15], ca = [x, .92, -.2], dy = pi[1] - ca[1], dz = pi[2] - ca[2], T = Math.hypot(dy, dz), h = Math.sqrt(Math.max(0, .43 * .43 - T * T / 4)), ro = [x, ca[1] + dy / 2 + dz / T * h, ca[2] + dz / 2 - dy / T * h]; a.apuntar(s_ + '_Thigh', s_ + '_Calf', [0, ro[1] - ca[1], ro[2] - ca[2]]); a.apuntar(s_ + '_Calf', s_ + '_Foot', [0, pi[1] - ro[1], pi[2] - ro[2]]); a.apuntar(s_ + '_Foot', s_ + '_Toe0', [0, -.25, 1]); a.brazo(s_, [s_ === 'L' ? .3 : -.3, -.95, .3], [0, -.3, .95]); }
    a.torcer('Neck', [1, 0, 0], -.35); J.par.visible = false;
  } else {
    a.modelo.position.set(0, 0, 0); if (J.ac === 'esquiva') { a.poner('sprint', 1.5, .05); r.rotation.x = Math.sin(k * Math.PI) * .55; r.position.y -= Math.sin(k * Math.PI) * .18; } else if (vv > 2.5) a.poner('run', vv / 3.4); else if (vv > .22) a.poner('walk', vv / 1.42); else a.poner('idle'); a.paso(dt);
    if (J.ac === 'golpe') { const g = mez(-2.1, 1.5, suave(lim(k * 1.7 - .25, 0, 1))); a.torcer('Spine1', [0, 1, 0], g * .35); const d = [Math.sin(g), .02, Math.cos(g)]; a.brazo('R', [d[0] - .2, -.25, d[2] * .8 + .2], d); empuna(J.par, a, d, false); }
    else if (J.ac === 'fuerte') { const g = k < .5 ? mez(.6, 2.5, suave(k * 2)) : mez(2.5, -.25, suave(lim((k - .5) * 5, 0, 1))), d = [0, Math.sin(g), Math.cos(g)]; a.torcer('Spine1', [1, 0, 0], k < .5 ? -.25 * k * 2 : .35); a.brazo('R', [-.15, d[1], d[2]], d); a.brazo('L', [.1, d[1] * .9, d[2]], [-.3, d[1], d[2]]); empuna(J.par, a, d, false); }
    else if (J.cubre) { a.brazo('R', [-.12, -.45, .9], [.15, .2, 1]); a.brazo('L', [.2, -.5, .8], [-.4, .2, 1]); empuna(J.par, a, [.02, .18, 1], true); } else if (J.ac === 'agua') { a.brazo('L', [.25, -.6, .7], [-.35, .9, .35]); empuna(J.par, a, [-.2, -1, .3], false); } else if (J.ac === 'esquiva') empuna(J.par, a, [-.2, -.2, -1], false);
    else if (peligro) { a.brazo('R', [-.3, -.8, .4], [.05, -.1, 1], .9); empuna(J.par, a, [.12, .75, .65], false); } else if (M.sol < .85) cubrir(a, J.par); else empuna(J.par, a, [-.05, -1, .22], false);
    if (vv > .5 && !J.ac) { J.pie += vv * dt; const z = vv > 2.5 ? 1.32 : .72; if (J.pie > z) { J.pie = 0; son(U.uMojado.value > .5 && Math.random() < .35 ? 'charco' : 'pie', vv > 2.5 ? 1.2 : .7); } }
  }
  r.visible = camD > 1.05; if (!r.visible) J.par.visible = false; M.huellas.poner(J.p.x, J.y, J.p.z, 1.1); if (J.bici) M.huellas.poner(J.p.x, J.y, J.p.z, .8, J.cara, 2.4);
}

// ——— transeúntes y palomas ———
const CARAS = ['Male_Adult_12', 'Female_Adult_07', 'Business_Male_02', 'Female_Adult_04', 'Male_Adult_14', 'Female_Adult_01', 'Female_Adult_12', 'Sports_Male_01', 'Male_Adult_18', 'Female_Adult_06', 'Construction_Male_07', 'Female_Adult_13'], pasantes = [], palomas = [];
const pisa = (x, z) => { const c = clase(x, z); return c >= 5 && c <= 8 && via(x, z) < -.35; };
function tramo(w, r0) { let m = null, mb = -9; for (let k = 0; k < 14; k++) { const a = (k < 9 && r0 !== null ? r0 + (k - 4) * .22 : Math.random() * 6.283), sx = Math.sin(a), cz = Math.cos(a); let l = 0; while (l < 26 && pisa(w.p.x + sx * (l + 1), w.p.z + cz * (l + 1)) && pisa(w.p.x + sx * (l + 1) + cz * .5, w.p.z + cz * (l + 1) - sx * .5)) l++; const q = l + (r0 !== null ? Math.cos(a - r0) * 9 : 0) + Math.random() * 3; if (l > 3 && q > mb) { mb = q; m = { x: w.p.x + sx * l * .94, z: w.p.z + cz * l * .94 }; } } return m; }
function gentio() { const n = [6, 11, 18][CAL]; for (let i = 0; i < n; i++) { const a = new Actor(CARAS[i % CARAS.length], { escala: .95 + Math.random() * .09 }), u = i % 5 === 4 ? null : paraguas(['#1d1f24', '#6e1c27', '#1f4a3a', '#a8802a', '#2b3f73', '#17181b', '#54305e'][i % 7], .95 + Math.random() * .15); M.esc.add(a.root); if (u) M.esc.add(u); pasantes.push({ a, u, p: V(9e4, 0), a_: null, v: 1.15 + Math.random() * .4, q: 0 }); } for (let i = 0; i < [5, 9, 16][CAL]; i++) { const q = M.hueco(LUG.parque[0] + (Math.random() - .5) * 26 + (i % 2 ? 128 : 0), LUG.parque[1] + (Math.random() - .5) * 26 + (i % 2 ? -72 : 0), .3), a = paloma(); M.esc.add(a.root); a.root.rotation.y = Math.random() * 6; palomas.push({ a, h: q, p: q.clone(), y: 0, vu: 0, d: 0, f: Math.random() * 9 }); } }
function vida(dt, foco) {
  const c = M.cam.position; for (const w of pasantes) {
    let d = Math.hypot(w.p.x - foco.x, w.p.z - foco.z); if (d > 78) { for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, R = 22 + Math.random() * 46, x = foco.x + Math.sin(a) * R, z = foco.z + Math.cos(a) * R; if (!pisa(x, z) || !M.libre(x, z, .35) || M.enCuadro(x, z) && R < 42) continue; w.p.set(x, 0, z); w.a_ = tramo(w, null); w.cara = Math.random() * 6; w.q = 0; if (w.a_) break; w.p.x = 9e4; } d = Math.hypot(w.p.x - foco.x, w.p.z - foco.z); }
    const ve = d < 80; w.a.root.visible = ve; if (w.u) w.u.visible = ve; if (!ve) continue; const v0 = { x: w.p.x, z: w.p.z }; let v = w.v;
    if (!w.a_ || dist(w.p, w.a_) < .9 || w.q > 1.5) { w.a_ = tramo(w, w.a_ && w.q <= 1.5 ? w.cara : null); w.q = 0; if (!w.a_) { w.p.x = 9e4; continue; } } const o = hacia(w.p, w.a_), aj = dist(w.p, J.p) < 1.3; w.cara = gira(w.cara, aj ? o + .9 : o, dt * 4); w.p.x += Math.sin(w.cara) * v * dt; w.p.z += Math.cos(w.cara) * v * dt; M.chocar(w.p, .3, v0); if (dist(w.p, v0) < v * dt * .4) w.q += dt; else w.q = Math.max(0, w.q - dt);
    const y = M.altura(w.p.x, w.p.z); w.y = w.y === undefined || Math.abs(w.y - y) > 1 ? y : mez(w.y, y, Math.min(1, dt * 10)); w.a.root.position.set(w.p.x, w.y, w.p.z); w.a.root.rotation.y = w.cara; const lejos = d > 45; w.sal = (w.sal || 0) + dt; if (!lejos || w.sal > .07) { w.a.poner('walk', v / 1.42); w.a.paso(w.sal); w.sal = 0; if (w.u) { if (M.sol < .85) cubrir(w.a, w.u); else w.u.visible = false; } } M.huellas.poner(w.p.x, w.y, w.p.z, 1.0);
  }
  for (const b of palomas) { const d = Math.hypot(b.h.x - c.x, b.h.z - c.z); b.a.root.visible = d < 60; if (d >= 60) continue; if (!b.vu && dist(b.p, J.p) < 3.2) { b.vu = 3 + Math.random() * 3; b.d = hacia(J.p, b.p) + (Math.random() - .5); }
    if (b.vu > 0) { b.vu -= dt; const s = b.vu > 1.4; b.p.x += Math.sin(b.d) * 5 * dt * (s ? 1 : .3); b.p.z += Math.cos(b.d) * 5 * dt * (s ? 1 : .3); b.y = s ? Math.min(7, b.y + dt * 4) : Math.max(0, b.y - dt * 5); b.a.root.rotation.y = b.d; b.a.root.updateMatrixWorld(true); const f = Math.sin(M.t * 30 + b.f) * 1.1; b.a.torcer('L_UpperArm', [0, 0, 1], f, true); b.a.torcer('R_UpperArm', [0, 0, 1], -f, true); if (b.vu <= 0) { b.vu = 0; b.y = 0; for (const h of ['L_UpperArm', 'R_UpperArm']) b.a.h[h]?.quaternion.copy(b.a.rep[h]); if (dist(b.p, b.h) > 20) b.p.copy(b.h); } } b.a.root.position.set(b.p.x, M.altura(b.p.x, b.p.z) + b.y, b.p.z); b.a.root.rotation.x = b.vu ? 0 : Math.max(0, Math.sin(M.t * 2.2 + b.f) - .75) * 2.4; }
}

// ——— cámara al hombro ———
const mira = new THREE.Vector3(), cp = new THREE.Vector3();
function camara(dt) {
  const jf = E.jefe(), quiere = jf ? 6.2 : J.bici ? 5.6 : tactil ? 4.3 : 3.9, cab = J.y + 1.56, hx = Math.cos(yaw) * .42, hz = -Math.sin(yaw) * .42, fh = M.visual(J.p.x, J.p.z, J.p.x + hx * 1.7, J.p.z + hz * 1.7), kh = Math.max(0, fh * 1.7 - .7), tx = J.p.x + hx * Math.min(1, kh), tz = J.p.z + hz * Math.min(1, kh), sx = Math.sin(yaw) * Math.cos(incl), sz = Math.cos(yaw) * Math.cos(incl), sy = Math.sin(incl); let d = quiere;
  for (const o of [0, .24, -.24]) { const ox = Math.cos(yaw) * o, oz = -Math.sin(yaw) * o; d = Math.min(d, Math.max(.55, M.visual(tx, tz, tx + ox + sx * (quiere + .3), tz + oz + sz * (quiere + .3)) * (quiere + .3) - .32)); }
  for (let t = .4; t <= d; t += .2) { const y = cab + sy * t, g = M.altura(tx + sx * t, tz + sz * t); if (y < g + .22) { d = Math.max(.55, t - .2); break; } }
  camD = salta ? d : d < camD ? mez(camD, d, Math.min(1, dt * 20)) : mez(camD, d, Math.min(1, dt * 3)); salta = false; const c = M.cam; cp.set(tx + sx * camD, cab + sy * camD, tz + sz * camD); cp.y = Math.max(cp.y, M.altura(cp.x, cp.z) + .22); c.position.copy(cp); const q = E.temblor; if (q > 0) { c.position.x += (Math.random() - .5) * q * .25; c.position.y += (Math.random() - .5) * q * .25; } c.lookAt(mira.set(tx, cab, tz)); const f = (innerWidth < innerHeight ? 68 : 57) + (J.bici ? J.v * .8 : 0); if (Math.abs(c.fov - f) > .1) { c.fov = mez(c.fov, f, Math.min(1, dt * 4)); c.updateProjectionMatrix(); } c.updateMatrixWorld();
}

// ——— tablero: vida, dirección, mapa ———
let base, relD = 0, ultimo = ''; const mm = $('mapita').getContext('2d'), CORTA = v => v.replace('Avenida Carrera', 'AK').replace('Avenida Calle', 'AC').replace('Carrera', 'KR').replace('Calle', 'CL').replace('Diagonal', 'DG').replace('Transversal', 'TV');
const SITIO = [['Unicentro', -30, -20, 165], ['Hotel La Fontana', -255, -325, 80], ['Parque Santa Bárbara', -322, -56, 66], ['Pirámide Siete', 195, -298, 45], ['Parque Santa Bárbara Norte', 231, 27, 30]];
function tablero() {
  $('vida').style.transform = `scaleX(${lim(J.hp / S.maxVida, 0, 1)})`; $('aguante').style.transform = `scaleX(${lim(J.st / 100, 0, 1)})`; $('plata').textContent = S.plata; $('aromas').textContent = S.agua; const nt = H.tunjos(); [...$('tunjos').children].forEach((e, i) => e.classList.toggle('va', i < nt));
  const o = H.objetivo(); $('meta').textContent = o.t; $('lejos').textContent = o.p ? `${Math.round(dist(o.p, J.p))} m` : ''; const b = E.jefe(); $('jefe').hidden = !b; tensar(!!b); if (b) { $('njefe').textContent = b.T.jefe; $('vjefe').style.transform = `scaleX(${Math.max(0, b.hp / b.T.hp)})`; }
  const n = !dialogo && H.cerca(); $('usar').hidden = !n; if (n) $('tusar').textContent = n.t; if (--relD <= 0) { relD = 6; const d = M.direccion(J.p.x, J.p.z); $('placa').hidden = !d; if (d) { $('pvia').textContent = CORTA(d.via); $('pnum').textContent = d.n.replace(/^#\s*/, ''); } const s = SITIO.find(s => Math.hypot(J.p.x - s[1], J.p.z - s[2]) < s[3]); const t = s ? s[0] : 'Santa Bárbara'; if (t !== ultimo) { ultimo = t; $('sitio').textContent = t; } }
  const g = mm, W = 240; g.fillStyle = '#1c211d'; g.fillRect(0, 0, W, W); g.save(); g.translate(W / 2, W / 2); g.rotate(yaw); const z = J.bici ? .8 : 1.35; g.scale(z, z); g.translate(-J.p.x, -J.p.z); g.drawImage(base, -700, -700, 1400, 1400); const p = (q, c, r) => { g.fillStyle = c; g.strokeStyle = '#000c'; g.lineWidth = 1.6 / z; g.beginPath(); g.arc(q.x, q.z, r / z, 0, 7); g.fill(); g.stroke(); };
  H.tintos.forEach(s => p(s.p, '#fff', 4.5)); H.gente.forEach(s => p(s.p, '#7fd6ff', 4.5)); H.bombillas.forEach(b_ => b_.g.visible && dist(b_.p, J.p) < 90 && p(b_.p, '#7dff9a', 4)); E.L.forEach(e => e.a && p(e.p, '#ff4a36', e.T.jefe ? 8 : 4)); if (o.p) { const dx = o.p.x - J.p.x, dz = o.p.z - J.p.z, l = Math.hypot(dx, dz) || 1, m = Math.min(l, 104 / z); p({ x: J.p.x + dx / l * m, z: J.p.z + dz / l * m }, '#ffd021', 7.5); }
  g.translate(J.p.x, J.p.z); g.rotate(-J.cara); g.scale(1 / z, 1 / z); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 11); g.lineTo(7, -8); g.lineTo(0, -4); g.lineTo(-7, -8); g.closePath(); g.fill(); g.stroke(); g.restore();
}
function mapaGrande() {
  const c = $('lienzo'), g = c.getContext('2d'), r = Math.min(devicePixelRatio, 2), w = c.clientWidth * r; c.width = c.height = w; const k = w / 1240, X = x => (x + 620) * k, u = []; g.drawImage(base, 80 / 1400 * base.width, 80 / 1400 * base.height, 1240 / 1400 * base.width, 1240 / 1400 * base.height, 0, 0, w, w); g.fillStyle = '#0a0d0a40'; g.fillRect(0, 0, w, w);
  const et = (x, z, t, col, R = 6, bold = 700) => { g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 2 * r; if (R) { g.beginPath(); g.arc(X(x), X(z), R * r, 0, 7); g.stroke(); g.fill(); } if (!t) return; g.font = `${bold} ${Math.round(13 * r * lim(c.clientWidth / 700, .72, 1))}px Barlow, sans-serif`; const a = g.measureText(t).width, de = X(x) + a + 14 * r > w, x0 = de ? X(x) - a - 10 * r : X(x) + 10 * r; if (u.some(q => Math.abs(q[1] - X(z)) < 15 * r && x0 < q[0] + q[2] && q[0] < x0 + a)) return; u.push([x0, X(z), a]); g.lineWidth = 4 * r; g.lineJoin = 'round'; g.strokeText(t, x0, X(z) + 4.5 * r); g.fillStyle = '#fff'; g.fillText(t, x0, X(z) + 4.5 * r); };
  const o = H.objetivo(); if (o.p) et(o.p.x, o.p.z, 'Objetivo', '#ffd021', 9, 800); et(J.p.x, J.p.z, 'Usted', '#ff4a36', 8, 800); SITIO.slice(0, 4).forEach(s => et(s[1], s[2], s[0], '#fff', 0, 800)); H.tintos.forEach(s => et(s.p.x, s.p.z, S.visto[s.id] ? s.nombre : 'Tintos', S.visto[s.id] ? '#fff' : '#b9bfb6', 5)); H.gente.forEach(n => et(n.p.x, n.p.z, n.nombre.split(',')[0], '#7fd6ff', 5));
}

// ——— ciclo ———
let antes = performance.now(), relT = 0, relR = 9, inicio = 0;
function ambienteCiudad(dt) { relR -= dt; if (relR < 0 && M.sol < .4) { relR = 11 + Math.random() * 20; M.rayo = .35; setTimeout(() => son('trueno', .8), 500 + Math.random() * 1500); } M.rayo = Math.max(0, (M.rayo || 0) - dt); M.cielo.u.rayo.value = M.rayo > 0 ? (Math.sin(M.rayo * 60) > -.2 ? .9 : .15) : 0; const g = M.A.U.uGolpe; g.value = Math.max(0, g.value - dt * 3); relT2 -= dt; if (relT2 < 0) { relT2 = .5; ambiente(U.uLluvia.value); } } let relT2 = 0;
const TOMAS = [[[-172, 2.2, -78], [-160, 2.6, -36], [-104, 5, -50]], [[-262, 2, -287.4], [-248, 2.4, -287], [-236, 7, -312]], [[-150, 3, -282], [-164, 5, -268], [-203, 12, -314]], [[-70, 32, 60], [-10, 40, 70], [260, 60, -80]]];
function cuadro(ms) {
  const cru = (ms - antes) / 1000, dt = Math.min(.05, cru); antes = ms; requestAnimationFrame(cuadro); if (document.visibilityState !== 'visible') return; M.fluidez(cru); M.huellas.limpiar();
  if (!empezo) { inicio += dt; const T = TOMAS[Math.floor(inicio / 11) % TOMAS.length], k = suave((inicio % 11) / 11) * .8 + .1, c = M.cam; const at = (a, b) => a.map((v, i) => mez(v, b[i], k)), p = at(T[0], T[1]); const abs = T[0][1] > 20 ? 0 : M.altura(p[0], p[2]); c.position.set(p[0], p[1] + abs, p[2]); c.lookAt(T[2][0], T[2][1] + (abs || 0), T[2][2]); c.fov = innerWidth < innerHeight ? 72 : 52; c.updateProjectionMatrix(); c.updateMatrixWorld(); foco.set(p[0], 0, p[2]); J.a.root.visible = J.par.visible = M.bici.visible = false; vida(dt, foco); H.paso(dt); E.adornos(dt); }
  else if (pausa) { M.huellas.listo(); return; }
  else { if (!dialogo && !fundiendo && !mapa) { andar(dt); E.paso(dt); } else if (dialogo) { J.a.poner('idle'); J.a.root.rotation.y = J.cara = gira(J.cara, hablando ? hacia(J.p, hablando.p) : J.cara, dt * 6); J.a.paso(dt); if (M.sol < .85) cubrir(J.a, J.par); M.bici.visible = false; M.huellas.poner(J.p.x, J.y, J.p.z, 1.1); } M.jug = J.p; camara(dt); vida(dt, J.p); H.paso(dt); E.adornos(dt); foco.copy(J.p); foco.y = J.y; if ((relT -= dt) <= 0) { relT = .08; tablero(); } }
  M.huellas.listo(); M.enC = null; ambienteCiudad(dt); M.paso(dt, foco); M.dibujar(); if (!M.primero) { M.primero = 1; $('carga').hidden = true; $('listo').hidden = false; document.body.classList.add('vivo'); }
}
const foco = V(-130, -60);

// ——— arranque ———
function pausar(v) { pausa = v; teclas.clear(); $('pausa').hidden = !v; $('seguro').hidden = true; if (v) guardar(); else antes = performance.now(); }
function empezar(d, callado) {
  S = { ...nueva(), ...d }; if (S.etapa === 3 && !S.gano) S.etapa = 2.5; const p = S.pos && M.libre(S.pos[0], S.pos[1], .33) ? V(...S.pos) : d ? H.junto(S.casa) : M.hueco(...LUG.inicio, .6); empezo = true; G.llevar(p); J.hp = S.maxVida; J.st = 100; H.alinear(); M.clima(H.clima()); const o = H.objetivo().p; J.cara = o ? hacia(p, o) : 0; yaw = J.cara + Math.PI; incl = .1; G.poblar(); if (!callado) iniciarAudio(); pausa = false; $('inicio').hidden = $('pausa').hidden = true; $('tablero').hidden = false; if (tactil) { $('tactil').hidden = false; document.body.classList.add('tactil'); } aviso(paseo ? 'Paseo libre por el barrio' : 'Unicentro, Bogotá', 2600);
}
$('seguir').onclick = () => pausar(false); $('callar').onclick = () => ($('callar').textContent = silenciar() ? 'Activar sonido' : 'Silenciar'); let arm = false; $('borrar').onclick = () => { if (!arm || $('seguro').hidden) { arm = true; $('seguro').hidden = false; return; } arm = false; try { for (const k of [GUARDA, 'aguacero-v2', 'aguacero-v1']) localStorage.removeItem(k); } catch {} paseo = false; empezar(null); };
for (const b of document.querySelectorAll('[data-cal]')) { b.classList.toggle('va', +b.dataset.cal === CAL); b.onclick = () => { guardar(); escribir('aguacero-calidad', b.dataset.cal); location.reload(); }; }
document.addEventListener('visibilitychange', () => { if (document.hidden && empezo && !dialogo && !pausa) pausar(true); antes = performance.now(); }); setInterval(() => { if (empezo && !pausa && !dialogo && !fundiendo && J.hp > 0) guardar(); }, 5000);
window.claude?.hot?.snapshot?.(() => (empezo ? { S, p: [J.p.x, J.p.z] } : null));

try {
  M = await crearMundo(L, CAL, (f, t) => { $('barra').style.transform = `scaleX(${f})`; if (t) $('paso').textContent = t; }, [() => recursosGente(['Delivery_Male_01', 'Dog_GermanShepard_01', 'Donkey_Grey_01', 'Bird_Sparrow_01', 'Police_Male_03', ...CARAS])]);
  M.clase = clase; M.huellas = new Huellas(M.esc, 96); const fr = new THREE.Frustum(), mt = new THREE.Matrix4(), bo = new THREE.Sphere(new THREE.Vector3(), 1.2); M.enCuadro = (x, z) => { if (!M.enC) { fr.setFromProjectionMatrix(mt.multiplyMatrices(M.cam.projectionMatrix, M.cam.matrixWorldInverse)); M.enC = 1; } bo.center.set(x, M.altura(x, z) + 1, z); return fr.intersectsSphere(bo); };
  E = new Espantos(M, J); H = new Historia(M, G); E.alCaer = e => { S.plata += e.T.plata; if (e.T.plata) son('plata'); H.cae(e); }; M.carros.alPitar = () => son('pito', .7); J.a = new Actor('Delivery_Male_01'); J.par = paraguas('#17305e', 1.06); M.bici = bici(); M.esc.add(J.a.root, J.par, M.bici); anidar(); gentio();
  base = document.createElement('canvas'); base.width = base.height = 1400; base.getContext('2d').drawImage(M.ent, (836) / 3072 * M.ent.width, 836 / 3072 * M.ent.height, 1400 / 3072 * M.ent.width, 1400 / 3072 * M.ent.height, 0, 0, 1400, 1400); { const g = base.getContext('2d'); g.fillStyle = '#fff'; g.globalCompositeOperation = 'soft-light'; g.fillRect(0, 0, 1400, 1400); }
  const pa = leerPartida(); M.clima(.72, true); if (pa) { S = { ...S, ...pa }; $('continuar').hidden = false; $('continuar').onclick = () => empezar(pa); $('jugar').textContent = 'Empezar de nuevo'; $('jugar').classList.add('flojo'); } H.alinear(); $('jugar').onclick = () => empezar(null); $('pasear').onclick = () => { paseo = true; empezar({ ...nueva(), gano: true, etapa: 3, bombillas: [0, 1, 2, 3, 4, 5, 6, 7] }); };
  M.ver = window.__juego = { M, E, H, J, G, S: () => S, empezar, accion, teclas, yaw: v => (yaw = v), incl: v => (incl = v), clase, via, edificado, camara, cuadro, THREE }; requestAnimationFrame(t => { antes = t; cuadro(t); });
} catch (e) { console.error(e); $('paso').textContent = /WebGL|context/i.test(e.message) ? 'Este equipo no pudo abrir gráficos 3D (WebGL 2). Pruebe en otro navegador.' : 'Se cayó la carga. Revise la conexión y vuelva a intentar.'; $('otra').hidden = false; $('otra').onclick = () => location.reload(); }
