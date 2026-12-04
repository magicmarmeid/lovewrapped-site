// Convierte las slides y las páginas del libro (HTML) en imágenes, dentro del
// navegador de la persona. Nada se sube a ningún servidor.
//
// Cómo: el HTML se mete en un SVG (<foreignObject>) con las tipografías
// incrustadas, el SVG se dibuja en un <canvas> y el canvas se guarda como PNG/JPEG.

const fontCache = new Map();

async function toDataUrl(url) {
  if (fontCache.has(url)) return fontCache.get(url);
  const p = (async () => {
    const blob = await (await fetch(url)).blob();
    return await new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  })();
  fontCache.set(url, p);
  return p;
}

/** Cambia url('…ttf') por las fuentes incrustadas (base64). */
async function inlineFonts(cssText, baseUrl) {
  const urls = [...new Set([...cssText.matchAll(/url\('([^']+\.ttf)'\)/g)].map((m) => m[1]))];
  let out = cssText;
  for (const u of urls) {
    const abs = new URL(u, baseUrl).href;
    out = out.split(`url('${u}')`).join(`url('${await toDataUrl(abs)}') `);
  }
  return out;
}

/**
 * Prepara un documento HTML (string) para dibujarlo.
 * Devuelve { css, nodes: [elementos del body] } con las fuentes incrustadas.
 */
async function prepare(html, baseUrl = location.href) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let css = [...doc.querySelectorAll('style')].map((s) => s.textContent).join('\n');
  // Dentro del SVG no hay <html>/<body>: sus estilos pasan al contenedor.
  css = css
    .replace(/:root\{/g, '.fo-root{')
    .replace(/html,body\{/g, '.fo-root{')
    .replace(/(^|[}\s])body\{/g, '$1.fo-root{')
    .replace(/@page\{[^}]*\}/g, '');
  css = await inlineFonts(css, baseUrl);
  return { css, doc };
}

function svgFor(css, node, w, h) {
  const xs = new XMLSerializer();
  const holder = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
  holder.setAttribute('class', 'fo-root');
  holder.setAttribute('style', `width:${w}px;height:${h}px;overflow:hidden;margin:0`);
  const style = document.createElementNS('http://www.w3.org/1999/xhtml', 'style');
  style.textContent = css;
  holder.appendChild(style);
  holder.appendChild(document.importNode(node, true));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${xs.serializeToString(holder)}</foreignObject></svg>`;
}

async function draw(svg, w, h, scale, type, quality, paint) {
  const img = new Image();
  img.decoding = 'sync';
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode().catch(() => new Promise((res) => (img.onload = res)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  // Safari a veces pinta la primera vez sin las fuentes: se dibuja dos veces.
  for (let i = 0; i < 2; i++) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    if (i === 0) await new Promise((r) => setTimeout(r, 120));
  }
  if (paint) await paint(ctx, scale);
  const blob = await new Promise((res) => canvas.toBlob(res, type, quality));
  canvas.width = canvas.height = 0; // liberar memoria (importante en iPhone)
  return blob;
}

/** Slide (documento HTML completo de 1080x1920) -> PNG. */
export async function slideToPng(html, { width = 1080, height = 1920, scale = 1, baseUrl } = {}) {
  const { css, doc } = await prepare(html, baseUrl);
  const node = doc.body.firstElementChild;
  const shots = takeShots(node);
  const paint = shots.length ? (ctx, sc) => paintShots(ctx, shots, sc) : null;
  return draw(svgFor(css, node, width, height), width, height, scale, 'image/png', undefined, paint);
}

// iPhone (Safari) no dibuja <img> dentro del SVG: las fotos se quitan de la
// página y se pintan encima, ya en el canvas. data-x/y/s: posición y lado
// (px en historias, mm en el libro); data-cx/cy/rot: giro; data-r: esquinas; data-z: acercar.
function takeShots(root) {
  return [...root.querySelectorAll('img[data-photo]')].map((img) => {
    const d = img.dataset;
    const s = +d.s;
    const shot = { src: img.getAttribute('src'), x: +d.x, y: +d.y, s, cx: d.cx ? +d.cx : +d.x + s / 2, cy: d.cy ? +d.cy : +d.y + s / 2, rot: +d.rot || 0, r: +d.r || 0, z: +d.z || 1 };
    img.removeAttribute('src');
    return shot;
  });
}

async function paintShots(ctx, shots, k) {
  for (const sh of shots) {
    const im = new Image();
    im.src = sh.src;
    await im.decode().catch(() => new Promise((res) => (im.onload = im.onerror = res)));
    if (!im.naturalWidth) continue;
    // "object-fit: cover": recorte cuadrado centrado.
    const side = Math.min(im.naturalWidth, im.naturalHeight) / sh.z;
    const sx = (im.naturalWidth - side) / 2;
    const sy = (im.naturalHeight - side) / 2;
    const x = (sh.x - sh.cx) * k, y = (sh.y - sh.cy) * k, w = sh.s * k;
    ctx.save();
    ctx.translate(sh.cx * k, sh.cy * k);
    ctx.rotate((sh.rot * Math.PI) / 180);
    if (sh.r) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, w, sh.r * k);
      else ctx.rect(x, y, w, w);
      ctx.clip();
    }
    ctx.drawImage(im, sx, sy, side, side, x, y, w, w);
    ctx.restore();
  }
}

/**
 * Libro (documento con varias <section class="pg">) -> lista de JPEG, una por página.
 * pageMm: lado de la página en mm (200 pantalla, 206 imprenta). dpi: resolución.
 */
export async function bookToJpegs(html, { pageMm, dpi = 150, quality = 0.9, baseUrl, onProgress } = {}) {
  const { css, doc } = await prepare(html, baseUrl);
  const px = Math.round((pageMm / 25.4) * 96); // tamaño CSS de la página
  const scale = dpi / 96;
  const pages = [...doc.querySelectorAll('section.pg')];
  const out = [];
  const pxPerMm = 96 / 25.4;
  for (let i = 0; i < pages.length; i++) {
    const shots = takeShots(pages[i]);
    const paint = shots.length ? (ctx, sc) => paintShots(ctx, shots, pxPerMm * sc) : null;
    out.push(await draw(svgFor(css, pages[i], px, px), px, px, scale, 'image/jpeg', quality, paint));
    onProgress?.(i + 1, pages.length);
  }
  return out;
}
