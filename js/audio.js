// Todo el sonido se sintetiza al vuelo: aguacero, truenos, tráfico lejano, un bambuco en 6/8 y los efectos.
let ctx, sal, mus, ruido, lluvia, trafico, paso = 0, sig = 0;
export let mudo = false, tenso = false; export const tensar = v => (tenso = v);
export function iniciarAudio() {
  if (ctx) return ctx.resume(); const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); sal = ctx.createGain(); sal.gain.value = mudo ? 0 : .8; const lim = ctx.createDynamicsCompressor(); sal.connect(lim).connect(ctx.destination); mus = ctx.createGain(); mus.gain.value = .2; mus.connect(sal);
  ruido = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = ruido.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = .97 * b + .03 * w; d[i] = w * .55 + b * 2.4; }
  const capa = (tipo, f, q, g) => { const s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true; const x = ctx.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; const v = ctx.createGain(); v.gain.value = g; s.connect(x).connect(v).connect(sal); s.start(0, Math.random() * 2); return v; };
  lluvia = [capa('bandpass', 5200, .3, 0), capa('bandpass', 1500, .4, 0), capa('lowpass', 420, .3, 0)]; trafico = capa('lowpass', 150, .8, .05); ambiente(.5); sig = ctx.currentTime; setInterval(tocar, 60);
}
export function ambiente(l) { if (!lluvia) return; const t = ctx.currentTime; lluvia[0].gain.setTargetAtTime(.035 * l, t, .8); lluvia[1].gain.setTargetAtTime(.075 * l * l + .012 * l, t, .8); lluvia[2].gain.setTargetAtTime(.16 * l * l, t, .8); trafico.gain.setTargetAtTime(.075 - .03 * l, t, .8); }
export function silenciar() { mudo = !mudo; if (sal) sal.gain.value = mudo ? 0 : .8; return mudo; }
function tono(f, t, d, o, v, s = sal, fin) { const a = ctx.createOscillator(), g = ctx.createGain(); a.type = o; a.frequency.setValueAtTime(f, t); if (fin) a.frequency.exponentialRampToValueAtTime(fin, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); a.connect(g).connect(s); a.start(t); a.stop(t + d); }
function soplo(t, d, f, v, tipo = 'lowpass', s = sal) { const a = ctx.createBufferSource(); a.buffer = ruido; const x = ctx.createBiquadFilter(); x.type = tipo; x.frequency.value = f; const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); a.connect(x).connect(g).connect(s); a.start(t, Math.random() * 2); a.stop(t + d); }
const hz = n => 440 * 2 ** ((n - 69) / 12), AC = [[57, 60, 64], [62, 65, 69], [52, 56, 62], [57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59], [57, 60, 64]], ME = [76, 0, 72, 74, 76, 0, 77, 76, 74, 0, 72, 0, 71, 0, 68, 71, 74, 0, 72, 0, 0, 69, 0, 0];
function cuerda(f, t, v, d = 1.1) { const a = ctx.createOscillator(), b = ctx.createOscillator(), x = ctx.createBiquadFilter(), g = ctx.createGain(); a.type = 'triangle'; b.type = 'sawtooth'; a.frequency.value = f; b.frequency.value = f * 1.003; x.type = 'lowpass'; x.frequency.setValueAtTime(f * 7, t); x.frequency.exponentialRampToValueAtTime(f * 1.6, t + d * .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + d); a.connect(x); b.connect(x); x.connect(g).connect(mus); a.start(t); b.start(t); a.stop(t + d); b.stop(t + d); }
function tocar() {
  if (ctx.state !== 'running') return; if (sig < ctx.currentTime - 1) sig = ctx.currentTime; const e = tenso ? .145 : .235;
  while (sig < ctx.currentTime + .25) {
    const c = Math.floor(paso / 6), b = paso % 6, a = AC[c % 8], calla = !tenso && Math.floor(c / 16) % 3 === 2; // la guitarra descansa de vez en cuando
    if (!calla) { if (b === 0 || b === 4) cuerda(hz(a[0] - 12), sig, .5, 1.3); if (b === 2) cuerda(hz(a[2] - 12), sig, .32); if (b) cuerda(hz(a[b % 3]), sig, .16, .7); const m = ME[paso % 24]; if (m && Math.floor(paso / 48) % 2) cuerda(hz(m), sig, .3, 1.2); }
    if (tenso && (b === 0 || b === 3)) soplo(sig, .16, 170, 1.1, 'lowpass', mus); if (tenso && b % 2) soplo(sig, .05, 5000, .2, 'highpass', mus); sig += e; paso++;
  }
}
export function son(n, v = 1) {
  if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime;
  switch (n) {
    case 'aire': soplo(t, .17, 1400, .35, 'bandpass'); break; case 'golpe': soplo(t, .1, 900, .8); tono(150, t, .15, 'square', .18, sal, 60); break; case 'tapa': tono(700, t, .12, 'triangle', .3, sal, 420); soplo(t, .08, 3000, .3); break;
    case 'duele': tono(210, t, .3, 'sawtooth', .25, sal, 70); soplo(t, .2, 500, .5); break; case 'esquiva': soplo(t, .25, 700, .4); break; case 'chiflido': tono(1400, t, .18, 'sine', .3, sal, 2500); tono(2300, t + .2, .35, 'sine', .3, sal, 1500); break;
    case 'plata': tono(1900, t, .09, 'triangle', .14); tono(2500, t + .07, .22, 'triangle', .12); break; case 'cura': [523, 659, 784].forEach((f, i) => tono(f, t + i * .09, .4, 'sine', .22)); break; case 'tunjo': [440, 554, 659, 880, 1108].forEach((f, i) => tono(f, t + i * .13, 1.1, 'triangle', .24)); break;
    case 'mal': tono(180, t, .4, 'square', .14, sal, 90); break; case 'tumbo': soplo(t, .6, 260, 1); tono(80, t, .5, 'sine', .6, sal, 35); break; case 'trueno': soplo(t, 3.2, 150, .9 * v); soplo(t + .25, 2.4, 80, 1.1 * v); soplo(t + .02, .3, 900, .25 * v); break;
    case 'habla': tono(300 + Math.random() * 90, t, .07, 'triangle', .12); break; case 'pie': soplo(t, .07, 520 + Math.random() * 300, .13 * v); soplo(t + .015, .06, 3200, .035 * v, 'highpass'); break; case 'charco': soplo(t, .16, 1500, .14 * v, 'bandpass'); break;
    case 'pito': tono(392, t, .28, 'sawtooth', .06 * v); tono(494, t, .28, 'sawtooth', .06 * v); break; case 'ladra': tono(420, t, .11, 'sawtooth', .16, sal, 180); tono(400, t + .2, .12, 'sawtooth', .14, sal, 170); break; case 'llanto': tono(740, t, 1.6, 'sine', .1, sal, 380); tono(747, t + .05, 1.5, 'triangle', .05, sal, 384); break; case 'cadena': for (let i = 0; i < 7; i++) tono(2600 + Math.random() * 1800, t + i * .06, .06, 'square', .03); break;
  }
}
