// Fotos para el libro: se achican y se guardan SOLO en este navegador (IndexedDB),
// para que no se pierdan al recargar. Nunca se suben a ningún servidor.

export const MAX_PHOTOS = 20;
const LONG_SIDE = 1400; // suficiente para imprimir a 300 dpi la foto más grande del libro (~11,5 cm)
const PER_PHOTO_MS = 20000; // si una foto se demora más, se salta (no bloquea las demás)
const DB = 'lw-photos';
const STORE = 'photos';

let dbPromise = null;
function open() {
  // Una sola conexión para todo (abrirla cada vez es lento en Safari).
  dbPromise ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => {
      dbPromise = null;
      rej(r.error);
    };
  });
  return dbPromise;
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out?.result ?? out);
    t.onerror = () => rej(t.error);
  });
}

/** Fotos guardadas, en el orden en que se eligieron: [{ id, blob, at }] */
export async function loadPhotos() {
  try {
    const all = await tx('readonly', (s) => s.getAll());
    return (all || []).sort((a, b) => a.at - b.at).slice(0, MAX_PHOTOS);
  } catch {
    return [];
  }
}
export async function removePhoto(id) {
  await tx('readwrite', (s) => s.delete(id)).catch(() => {});
}
export async function clearPhotos() {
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

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

/** Achica una foto a JPEG. Devuelve null si no se puede leer o se demora demasiado. */
async function shrink(file) {
  let pic;
  try {
    pic = await withTimeout(decode(file), PER_PHOTO_MS);
    const k = Math.min(1, LONG_SIDE / Math.max(pic.w, pic.h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(pic.w * k));
    c.height = Math.max(1, Math.round(pic.h * k));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pic.src, 0, 0, c.width, c.height);
    const blob = await withTimeout(new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)), PER_PHOTO_MS);
    c.width = c.height = 0; // liberar memoria (importante en iPhone)
    return blob;
  } catch {
    return null; // p. ej. HEIC en un navegador que no lo entiende
  } finally {
    pic?.done();
  }
}

/**
 * Agrega fotos hasta llegar a 20, una por una. Después de cada foto llama a
 * onEach(hechas, total) para que la pantalla la muestre de inmediato.
 * Devuelve { added, skipped, full }.
 */
export async function addPhotos(files, current, onEach = () => {}) {
  let added = 0;
  let skipped = 0;
  const room = MAX_PHOTOS - current;
  const take = files.slice(0, Math.max(0, room));
  for (let i = 0; i < take.length; i++) {
    const f = take[i];
    if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)) {
      skipped++;
    } else {
      const blob = await shrink(f);
      if (!blob) skipped++;
      else {
        const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        await tx('readwrite', (s) => s.put({ id, blob, at: Date.now() + i }));
        added++;
      }
    }
    await onEach(i + 1, take.length);
  }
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
