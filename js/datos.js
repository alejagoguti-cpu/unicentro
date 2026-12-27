// Carga: tablas de enteros guardadas en PNG sin pérdida, imágenes y texturas en capas.
import * as THREE from 'three';

export const movil = matchMedia('(pointer: coarse)').matches;
export let recibido = 0;
// En celulares la memoria es poca: menos imágenes abiertas a la vez y cada una se suelta apenas pasa a la tarjeta gráfica.
export const MEM = { chico: false, minimo: false };
export async function porTandas(lista, f) { let i = 0; const n = MEM.chico ? 3 : 12; await Promise.all(Array.from({ length: n }, async () => { while (i < lista.length) { const k = i++; await f(lista[k], k); } })); }
const oyentes = new Set();
export const alRecibir = f => { oyentes.add(f); return () => oyentes.delete(f); };

export async function bytes(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`No se pudo cargar ${url}`);
  const partes = [], rd = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; partes.push(value); n += value.length; recibido += value.length; oyentes.forEach(f => f(recibido)); }
  const o = new Uint8Array(n); let p = 0; for (const a of partes) { o.set(a, p); p += a.length; } return o;
}
export const json = async url => JSON.parse(new TextDecoder().decode(await bytes(url)));
export const imagen = async url => createImageBitmap(new Blob([await bytes(url)]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });

export async function menor(img, ancho) { // copia reducida para celulares; si el navegador no sabe reducir, queda la original
  if (!MEM.chico || img.width <= ancho) return img; try { const b = await createImageBitmap(img, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: ancho, resizeHeight: Math.round(ancho * img.height / img.width), resizeQuality: 'high' }); img.close(); return b; } catch { return img; }
}

// PNG gris de 8 bits escrito por nosotros (un filtro 0 por fila): se lee sin pasar por un lienzo, así los bytes llegan exactos
export async function caja(url) {
  const b = await bytes(url), d = new DataView(b.buffer), idat = []; let i = 8, W = 0, H = 0;
  while (i < b.length) { const n = d.getUint32(i), t = String.fromCharCode(...b.subarray(i + 4, i + 8)); if (t === 'IHDR') { W = d.getUint32(i + 8); H = d.getUint32(i + 12); } if (t === 'IDAT') idat.push(b.subarray(i + 8, i + 8 + n)); i += 12 + n; }
  const crudo = new Uint8Array(await new Response(new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const r = new Uint8Array(W * H); for (let y = 0; y < H; y++) r.set(crudo.subarray(y * (W + 1) + 1, (y + 1) * (W + 1)), y * W);
  const hn = new DataView(r.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(r.subarray(4, 4 + hn))), base = 4 + hn;
  // devuelve las columnas de una tabla como arreglos con tipo
  return nombre => {
    const [t, N, C, o, delta] = h[nombre], w = +t[1], T = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array }[t], cols = [];
    for (let c = 0; c < C; c++) {
      const a = new T(N); let ac = 0;
      const q0 = base + o + c * N, paso = N * C;
      if (w === 1) for (let k = 0; k < N; k++) a[k] = ac = (delta ? ac : 0) + r[q0 + k];
      else if (w === 2) for (let k = 0; k < N; k++) a[k] = ac = (delta ? ac : 0) + (r[q0 + k] | r[q0 + k + paso] << 8);
      else for (let k = 0; k < N; k++) a[k] = ac = ((delta ? ac : 0) + (r[q0 + k] | r[q0 + k + paso] << 8 | r[q0 + k + paso * 2] << 16 | r[q0 + k + paso * 3] << 24)) | 0;
      cols.push(a);
    }
    cols.n = N; return cols;
  };
}

export function textura(img, o = {}) {
  const t = new THREE.Texture(img); t.flipY = false; t.premultiplyAlpha = false; if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = o.repetir ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = o.aniso ?? 8; t.generateMipmaps = o.mips !== false; t.minFilter = o.mips === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.needsUpdate = true; if (MEM.chico && !o.guardar) t.onUpdate = () => { img.close?.(); t.onUpdate = null; }; return t;
}
export function datos(arr, w, h, formato = THREE.RedFormat, tipo = THREE.UnsignedByteType, filtro = THREE.LinearFilter) {
  const t = new THREE.DataTexture(arr, w, h, formato, tipo); t.minFilter = t.magFilter = filtro; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

// Arreglo de texturas: cada capa se sube directo desde la imagen, sin copias intermedias
export class Capas {
  constructor(renderer, lado, n, { srgb = true, repetir = true, aniso = 8, alto = lado } = {}) {
    const gl = this.gl = renderer.getContext(); this.r = renderer; this.lado = lado; this.alto = alto; this.n = n; this.srgb = srgb; this.tex = new THREE.DataArrayTexture(null, lado, alto, n);
    const id = gl.createTexture(), niv = Math.floor(Math.log2(lado)) + 1, ext = gl.getExtension('EXT_texture_filter_anisotropic'); this.id = id;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, id); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, niv, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, lado, alto, n);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const w = repetir ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, w);
    if (ext) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    const p = renderer.properties.get(this.tex); p.__webglTexture = id; p.__webglInit = true; this.tex.version = 0; renderer.resetState();
  }
  poner(capa, img) {
    const gl = this.gl; let f = img; if (this.reduce(capa, img)) { img.close?.(); return; }
    if (img.width !== this.lado || img.height !== this.alto) { const c = this.lienzo ||= new OffscreenCanvas(this.lado, this.alto), g = this.ctx ||= c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, img.width, img.height, 0, 0, this.lado, this.alto); f = c; }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.id); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, capa, this.lado, this.alto, 1, gl.RGBA, gl.UNSIGNED_BYTE, f); this.r.resetState(); img.close?.();
  }
  // achica en la tarjeta gráfica, sin perder el color que hay bajo lo transparente
  reduce(capa, img) {
    const k = Math.log2(img.width / this.lado); if (k < 1 || k % 1 || img.height !== this.alto * 2 ** k) return false; const gl = this.gl, R = gl.READ_FRAMEBUFFER;
    const t = gl.createTexture(), fb = gl.createFramebuffer(); this.r.resetState(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texStorage2D(gl.TEXTURE_2D, k + 1, this.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, img.width, img.height); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, img.width, img.height, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(R, fb); gl.framebufferTexture2D(R, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, k); const bien = gl.checkFramebufferStatus(R) === gl.FRAMEBUFFER_COMPLETE;
    if (bien) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.id); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, capa, 0, 0, this.lado, this.alto); } gl.bindFramebuffer(R, null); gl.deleteFramebuffer(fb); gl.deleteTexture(t); this.r.resetState(); return bien;
  }
  mips() { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.id); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); this.r.resetState(); }
  soltar() { this.gl.deleteTexture(this.id); }
}
