// Siluetas en planta cuya geometría fotográfica se reemplaza por arquitectura modelada (con sus patios).
const D = [], P = []; let caja = null;
const dentro = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
export const quitar = (siluetas, patios = []) => { D.push(...siluetas); P.push(...patios); caja = null; };
export function reemplazado(x, z) { if (!D.length) return false; caja ||= D.map(r => [Math.min(...r.map(p => p[0])), Math.min(...r.map(p => p[1])), Math.max(...r.map(p => p[0])), Math.max(...r.map(p => p[1]))]); for (let i = 0; i < D.length; i++) { const b = caja[i]; if (x >= b[0] && z >= b[1] && x <= b[2] && z <= b[3] && dentro(D[i], x, z)) return !P.some(q => dentro(q, x, z)); } return false; }
