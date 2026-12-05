// Fotos para el libro: se achican y se quedan SOLO en este navegador (en memoria,
// con copia en IndexedDB para no perderlas al recargar). Nunca se suben a ningún servidor.

export const MAX_PHOTOS = 20;
const LONG_SIDE = 1400; // suficiente para imprimir a 300 dpi la foto más grande del libro (~11,5 cm)
const PER_PHOTO_MS = 20000; // si una foto se demora más, se salta (no bloquea las demás)
const DB = 'lw-photos';
const STORE = 'photos';

// Las fotos viven en memoria (la pantalla nunca espera a nadie). IndexedDB es
// solo una copia para no perderlas al recargar: con tiempo máximo, y si falla
// o se traba (pasa en iPhone), se sigue sin ella.
const DB_MS = 5000;
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

let dbPromise = null;
let dbBroken = false;
function open() {
  // Una sola conexión para todo (abrirla cada vez es lento en Safari).
  dbPromise ??= withTimeout(
    new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('blocked'));
    }),
    DB_MS,
  ).catch((e) => {
    dbPromise = null;
    throw e;
  });
  return dbPromise;
}
async function tx(mode, fn) {
  if (dbBroken) throw new Error('db');
  try {
    const db = await open();
    return await withTimeout(
      new Promise((res, rej) => {
        const t = db.transaction(STORE, mode);
        const out = fn(t.objectStore(STORE));
        t.oncomplete = () => res(out?.result ?? out);
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error || new Error('abort')); // p. ej. sin espacio
      }),
      DB_MS,
    );
  } catch (e) {
    dbBroken = true; // no volver a esperarla en esta visita
    throw e;
  }
}

let mem = null; // [{ id, blob, thumb, at }]

/** Fotos, en el orden en que se eligieron: [{ id, blob, thumb, at }] */
export async function loadPhotos() {
  if (!mem) {
    try {
      mem = ((await tx('readonly', (s) => s.getAll())) || []).sort((a, b) => a.at - b.at);
    } catch {
      mem = [];
    }
    if (mem.length > MAX_PHOTOS) mem = mem.slice(0, MAX_PHOTOS);
  }
  return mem.slice();
}
export async function removePhoto(id) {
  mem = (mem || []).filter((p) => p.id !== id);
  tx('readwrite', (s) => s.delete(id)).catch(() => {});
}
export async function clearPhotos() {
  mem = [];
  await tx('readwrite', (s) => s.clear()).catch(() => {});
}

// Abrir la foto con <img> es mucho más rápido en iPhone que createImageBitmap,
// y respeta la orientación de la cámara.
function decodeImg(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => res({ src: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rej(new Error('decode'));
    };
    img.src = url;
  });
}
async function decode(file) {
  try {
    return await decodeImg(file);
  } catch {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { src: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close?.() };
  }
}


const THUMB = 240; // miniatura para la pantalla (mucho más liviana que la foto)
const toJpeg = (c, q) => withTimeout(new Promise((r) => c.toBlob(r, 'image/jpeg', q)), PER_PHOTO_MS);

/**
 * Achica una foto a JPEG y saca su miniatura del mismo dibujo.
 * Devuelve { blob, thumb } o null si no se puede leer o se demora demasiado.
 */
async function shrink(file, stage = () => {}) {
  let pic;
  try {
    pic = await withTimeout(decode(file), PER_PHOTO_MS);
    stage('resize');
    const k = Math.min(1, LONG_SIDE / Math.max(pic.w, pic.h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(pic.w * k));
    c.height = Math.max(1, Math.round(pic.h * k));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pic.src, 0, 0, c.width, c.height);
    pic.done();
    pic = null; // soltar la foto original cuanto antes (memoria del iPhone)
    // Miniatura cuadrada (recorte centrado), a partir de la foto ya achicada.
    const side = Math.min(c.width, c.height);
    const tc = document.createElement('canvas');
    tc.width = tc.height = THUMB;
    tc.getContext('2d').drawImage(c, (c.width - side) / 2, (c.height - side) / 2, side, side, 0, 0, THUMB, THUMB);
    stage('encode');
    const [blob, thumb] = await Promise.all([toJpeg(c, 0.85), toJpeg(tc, 0.8)]);
    c.width = c.height = tc.width = tc.height = 0; // liberar memoria (importante en iPhone)
    return blob ? { blob, thumb } : null;
  } catch {
    return null; // p. ej. HEIC en un navegador que no lo entiende
  } finally {
    pic?.done();
  }
}

/**
 * Agrega fotos hasta llegar a 20, de a 2 al tiempo (más es arriesgado por la
 * memoria del iPhone). Cada foto lista se le pasa a onEach(foto, hechas, total)
 * para que la pantalla la agregue de inmediato. Devuelve { added, skipped, full }.
 */
const AT_ONCE = 2;
export async function addPhotos(files, current, onEach = () => {}, onStage = () => {}) {
  let added = 0;
  let skipped = 0;
  let done = 0;
  const room = MAX_PHOTOS - current;
  const take = files.slice(0, Math.max(0, room));
  const base = Date.now();
  let next = 0;
  const worker = async () => {
    while (next < take.length) {
      const i = next++;
      const f = take[i];
      let photo = null;
      if (/^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)) {
        onStage(i, 'open');
        const r = await shrink(f, (st) => onStage(i, st));
        if (r) {
          photo = { id: `${base.toString(36)}-${i}-${Math.random().toString(36).slice(2, 6)}`, blob: r.blob, thumb: r.thumb, at: base + i };
          (mem ??= []).push(photo);
          mem.sort((a, b) => a.at - b.at);
          const saved = photo;
          tx('readwrite', (s) => s.put(saved)).catch(() => {}); // copia, sin esperarla
          added++;
        }
      }
      if (!photo) skipped++;
      done++;
      await onEach(photo, done, take.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, take.length) }, worker));
  return { added, skipped, full: files.length > take.length };
}

/** Para el libro: cada foto como data URL (el dibujo del libro no puede leer archivos sueltos). */
export function toDataUrls(photos) {
  return Promise.all(
    photos.map(
      (p) =>
        new Promise((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(r.result);
          r.onerror = rej;
          r.readAsDataURL(p.blob);
        }),
    ),
  );
}
