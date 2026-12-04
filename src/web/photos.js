// Fotos para el libro: se achican y se guardan SOLO en este navegador (IndexedDB),
// para que no se pierdan al recargar. Nunca se suben a ningún servidor.

export const MAX_PHOTOS = 20;
const LONG_SIDE = 1600; // suficiente para imprimir a 300 dpi una foto de ~13 cm
const DB = 'lw-photos';
const STORE = 'photos';

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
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
    return (all || []).sort((a, b) => a.at - b.at);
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

/** Achica una foto (respetando su orientación) a JPEG. Devuelve null si no se puede leer. */
async function shrink(file) {
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return null; // p. ej. HEIC en un navegador que no lo entiende
  }
  const k = Math.min(1, LONG_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
  c.width = c.height = 0;
  return blob;
}

/** Agrega fotos hasta llegar a 20. Devuelve { added, skipped, full }. */
export async function addPhotos(files, current) {
  let added = 0;
  let skipped = 0;
  let room = MAX_PHOTOS - current;
  for (const f of files) {
    if (room <= 0) break;
    if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)) {
      skipped++;
      continue;
    }
    const blob = await shrink(f);
    if (!blob) {
      skipped++;
      continue;
    }
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    await tx('readwrite', (s) => s.put({ id, blob, at: Date.now() + added }));
    added++;
    room--;
  }
  return { added, skipped, full: files.length > added + skipped };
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
