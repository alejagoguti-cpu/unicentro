// Canal de la 127: cabezales donde pasa bajo las vías, barandas amarillas, puentes peatonales y tubería que lo cruza.
import { terreno as T, llano } from './suelo.js';
import { Pieza } from './piezas.js';
import { Obra, materialesObra } from './obra.js';
import { TRAMOS, BORDE, centro, coseno } from './eje.js';

export function canal(S) {
  const o = new Obra(S, { col: [.44, .425, .39] }), M = o.M, C = S.calle, H = [.47, .455, .415];
  const baranda = (a, b, color, alto = 1.05) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.6)), P = t => a.map((v, i) => v + (b[i] - v) * t); M.tono(color, .5, .25, .6); for (let i = 0; i <= n; i++) { const p = P(i / n); M.en(...p).cil(.035, .035, alto, 10); C.estorbo(p[0], p[2], .15); } for (const h of [alto, alto * .55]) { const p = P(0), q = P(1); M.en().tubo([[p[0], p[1] + h, p[2]], [q[0], q[1] + h, q[2]]], .032, 8); } };
  TRAMOS.forEach(([x0, x1], t) => [[x0, 1], [x1, -1]].forEach(([x, s]) => {
    if (Math.abs(x) > 598) return; const w = BORDE / coseno(x), za = centro(x) - w, zb = centro(x) + w, F = s < 0 ? o.frente([x, za], [x, zb]) : o.frente([x, zb], [x, za]), g = llano(x, centro(x)), L = F.L, m = L / 2;
    F.muro(0, L, g - 3.2, g + .02, { tipo: 3 }); // cabezal y boca del box
    M.tono('#050606', 1, 0, .1).en(...F.P(m, g - 1.98, .012), F.an).caja(3.5, 1.7, .02, .002); for (const k of [-1, 1]) F.prisma(m + k * 1.95 - .18, m + k * 1.95 + .18, g - 3, g - 1.0, 0, .22, { tipo: 3, col: H }); F.prisma(m - 2.13, m + 2.13, g - 1.13, g - .75, 0, .26, { tipo: 3, col: H });
    const kr15 = x === -181 || x === -149.4; F.prisma(-.3, L + .3, g - .2, g + (kr15 ? .85 : .28), -.28, .02, { tipo: 3, col: H });
    if (!kr15) baranda([x - s * .13, g + .28, za - .2], [x - s * .13, g + .28, zb + .2], '#d9a012', .95); else for (let i = 0; i <= 8; i++) C.estorbo(x, za + (zb - za) * i / 8, .75);
  }));
  // puentes peatonales
  for (const [ax, az, bx, bz, w, color] of [[-460.6, -303.6, -463.4, -289.2, 1.7, '#7e8482'], [424.6, -269.4, 428.4, -256.8, 1.5, '#d9a012']]) {
    const L = Math.hypot(bx - ax, bz - az), an = Math.atan2(-(bz - az), bx - ax), ya = T(ax, az), yb = T(bx, bz), y = Math.max(ya, yb) + .12, k = [(bx - ax) / L, (bz - az) / L]; M.tono('#8d8a81', .85, 0, .6).en((ax + bx) / 2, y - .16, (az + bz) / 2, an).caja(L, .3, w, .02);
    for (const s of [-1, 1]) baranda([ax - k[1] * s * w * .46, y, az + k[0] * s * w * .46], [bx - k[1] * s * w * .46, y, bz + k[0] * s * w * .46], color);
  }
  M.tono('#33463a', .6, .3, .7).en().tubo([[-410.4, T(-410.4, -293.4) - .3, -293.4], [-410.6, T(-410.4, -293.4) + .35, -292.2], [-412.7, T(-412.9, -278.6) + .35, -279.8], [-412.9, T(-412.9, -278.6) - .3, -278.6]], .23, 14, 30);
  o.montar(materialesObra());
}
