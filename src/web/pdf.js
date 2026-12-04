// Escritor de PDF mínimo: una imagen JPEG por página, sin librerías.
// Para la versión imprenta agrega TrimBox/BleedBox (la imprenta sabe dónde cortar).

const MM = 72 / 25.4; // puntos por mm

async function jpegSize(bytes) {
  // Busca el marcador SOF para leer ancho y alto.
  let p = 2;
  while (p < bytes.length) {
    if (bytes[p] !== 0xff) break;
    const marker = bytes[p + 1];
    const len = (bytes[p + 2] << 8) | bytes[p + 3];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { h: (bytes[p + 5] << 8) | bytes[p + 6], w: (bytes[p + 7] << 8) | bytes[p + 8] };
    }
    p += 2 + len;
  }
  throw new Error('JPEG sin tamaño');
}

/**
 * jpegs: Blob[] (una por página)
 * pageMm: lado de la página (cuadrada) en mm; bleedMm: sangrado por lado (0 en pantalla)
 */
export async function jpegsToPdf(jpegs, { pageMm, bleedMm = 0, title = '' } = {}) {
  const enc = new TextEncoder();
  const parts = [];
  const offsets = [];
  let size = 0;
  const push = (x) => {
    const b = typeof x === 'string' ? enc.encode(x) : x;
    parts.push(b);
    size += b.length;
  };
  const obj = (n, body) => {
    offsets[n] = size;
    push(`${n} 0 obj\n`);
    for (const b of [].concat(body)) push(b);
    push('\nendobj\n');
  };

  const side = (pageMm * MM).toFixed(2);
  const trim = `[${(bleedMm * MM).toFixed(2)} ${(bleedMm * MM).toFixed(2)} ${((pageMm - bleedMm) * MM).toFixed(2)} ${((pageMm - bleedMm) * MM).toFixed(2)}]`;
  const n = jpegs.length;
  // 1 catálogo, 2 páginas, 3 info; por página: página, contenido, imagen
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const kids = Array.from({ length: n }, (_, i) => `${4 + i * 3} 0 R`).join(' ');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  const safeTitle = title.replace(/[()\\]/g, '');
  const utf16 = [0xfe, 0xff];
  for (const ch of safeTitle) {
    const c = ch.codePointAt(0);
    if (c > 0xffff) continue;
    utf16.push(c >> 8, c & 0xff);
  }
  obj(3, `<< /Title <${utf16.map((b) => b.toString(16).padStart(2, '0')).join('')}> /Producer (Love Wrapped by MAVA) >>`);

  for (let i = 0; i < n; i++) {
    const bytes = new Uint8Array(await jpegs[i].arrayBuffer());
    const { w, h } = await jpegSize(bytes);
    const pg = 4 + i * 3;
    const boxes = bleedMm ? ` /TrimBox ${trim} /BleedBox [0 0 ${side} ${side}]` : '';
    obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${side} ${side}]${boxes} /Resources << /XObject << /Im${i} ${pg + 2} 0 R >> >> /Contents ${pg + 1} 0 R >>`);
    const content = `q ${side} 0 0 ${side} 0 0 cm /Im${i} Do Q`;
    obj(pg + 1, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    obj(pg + 2, [`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`, bytes, '\nendstream']);
  }

  const xref = size;
  const count = 4 + n * 3;
  let x = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i++) x += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  push(x);
  push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
