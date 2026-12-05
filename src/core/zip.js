// Lector mínimo de archivos .zip, sin librerías externas.
// Usa DecompressionStream, que traen los navegadores modernos
// (Safari 16.4+, Chrome 80+) y Node 18+. Todo ocurre en el dispositivo.
//
// Lee por pedazos: un chat exportado con multimedia puede pesar varios GB,
// así que nunca se carga el archivo entero. Solo se lee el índice del zip,
// el texto del chat y unos pocos bytes de cada nota de voz (para su duración).

import { ChatError } from './errors.js?v=1796482368';
import { mediaKind } from './lexicon.js?v=1796482368';
import { audioDuration, AUDIO_HEAD_BYTES, AUDIO_TAIL_BYTES, AUDIO_RETRY_BYTES } from './audio.js?v=1796482368';

const SIG_EOCD = 0x06054b50;
const SIG_EOCD64_LOC = 0x07064b50;
const SIG_EOCD64 = 0x06064b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_LOCAL = 0x04034b50;
const MAX32 = 0xffffffff;

/**
 * Una "fuente" de bytes: { size, read(offset, length) -> Promise<Uint8Array> }.
 * Puede ser un Uint8Array en memoria o un File/Blob del navegador.
 */
export function bytesSource(bytes) {
  return { size: bytes.length, read: async (o, n) => bytes.subarray(o, o + n) };
}
export function blobSource(blob) {
  return {
    size: blob.size,
    read: async (o, n) => new Uint8Array(await blob.slice(o, o + n).arrayBuffer()),
  };
}

export function isZip(bytes) {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

const dv = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const u64 = (view, p) => view.getUint32(p, true) + view.getUint32(p + 4, true) * 2 ** 32;

/** Lee el índice (directorio central) del zip. Soporta ZIP64 (más de 4 GB). */
export async function listEntries(src) {
  const tailLen = Math.min(src.size, 22 + 65535 + 20);
  const tailStart = src.size - tailLen;
  const tail = await src.read(tailStart, tailLen);
  const tv = dv(tail);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tv.getUint32(i, true) === SIG_EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ChatError('ZIP_UNREADABLE', 'no EOCD');
  let count = tv.getUint16(eocd + 10, true);
  let cdSize = tv.getUint32(eocd + 12, true);
  let cdOffset = tv.getUint32(eocd + 16, true);

  // ZIP64: el "fin del directorio" real está antes, señalado por un localizador.
  const loc = eocd - 20;
  if (loc >= 0 && tv.getUint32(loc, true) === SIG_EOCD64_LOC) {
    const e64Offset = u64(tv, loc + 8);
    const e64 = await src.read(e64Offset, 56);
    const ev = dv(e64);
    if (ev.getUint32(0, true) !== SIG_EOCD64) throw new ChatError('ZIP_UNREADABLE', 'bad zip64 eocd');
    count = u64(ev, 32);
    cdSize = u64(ev, 40);
    cdOffset = u64(ev, 48);
  }

  const cd = await src.read(cdOffset, cdSize);
  const view = dv(cd);
  const utf8 = new TextDecoder('utf-8');
  const entries = [];
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (p + 46 > cd.length || view.getUint32(p, true) !== SIG_CENTRAL) {
      throw new ChatError('ZIP_UNREADABLE', 'bad central dir');
    }
    const method = view.getUint16(p + 10, true);
    let compSize = view.getUint32(p + 20, true);
    let size = view.getUint32(p + 24, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    let localOffset = view.getUint32(p + 42, true);
    const name = utf8.decode(cd.subarray(p + 46, p + 46 + nameLen));

    // Campo extra ZIP64: trae los tamaños/posición que no caben en 32 bits.
    let x = p + 46 + nameLen;
    const xEnd = x + extraLen;
    while (x + 4 <= xEnd) {
      const id = view.getUint16(x, true);
      const len = view.getUint16(x + 2, true);
      if (id === 0x0001) {
        let q = x + 4;
        if (size === MAX32) (size = u64(view, q)), (q += 8);
        if (compSize === MAX32) (compSize = u64(view, q)), (q += 8);
        if (localOffset === MAX32) localOffset = u64(view, q);
      }
      x += 4 + len;
    }
    entries.push({ name, method, compSize, size, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/** Dónde empiezan los datos de una entrada (después de su encabezado local). */
async function dataStart(src, entry) {
  const h = await src.read(entry.localOffset, 30);
  const v = dv(h);
  if (h.length < 30 || v.getUint32(0, true) !== SIG_LOCAL) throw new ChatError('ZIP_UNREADABLE', 'bad local header');
  return entry.localOffset + 30 + v.getUint16(26, true) + v.getUint16(28, true);
}

async function inflateRaw(data) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Bytes completos (ya descomprimidos) de una entrada. */
export async function readEntry(src, entry) {
  const start = await dataStart(src, entry);
  const data = await src.read(start, entry.compSize);
  if (entry.method === 0) return data;
  if (entry.method === 8) {
    try {
      return await inflateRaw(data);
    } catch (err) {
      throw new ChatError('ZIP_UNREADABLE', String(err));
    }
  }
  throw new ChatError('ZIP_UNREADABLE', `method ${entry.method}`);
}

const baseName = (n) => n.split('/').pop();
const isJunk = (n) => n.startsWith('__MACOSX/') || baseName(n).startsWith('._');

/** Elige el archivo del chat dentro del zip. */
export function pickChatEntry(entries) {
  const txt = entries.filter((e) => /\.txt$/i.test(baseName(e.name)) && !isJunk(e.name));
  if (!txt.length) return null;
  // iPhone lo llama _chat.txt; Android "WhatsApp Chat with ….txt" / "Chat de WhatsApp con ….txt".
  return (
    txt.find((e) => /(^|\/)_chat\.txt$/i.test(e.name)) ||
    txt.find((e) => /whatsapp/i.test(e.name)) ||
    txt.sort((a, b) => b.size - a.size)[0]
  );
}

/** Devuelve los bytes del archivo de chat dentro de un .zip (en memoria). */
export async function extractChatFromZip(bytes) {
  const src = bytesSource(bytes);
  const entry = pickChatEntry(await listEntries(src));
  if (!entry) throw new ChatError('ZIP_WITHOUT_CHAT');
  return readEntry(src, entry);
}

/**
 * Duración (en segundos) de cada nota de voz del zip: { "00000008-AUDIO-….opus": 12.4 }.
 * Solo lee el principio y el final de cada audio. Nunca lanza errores: un audio
 * que no se entiende simplemente no aparece.
 */
export async function audioDurationsFromZip(src, entries) {
  const out = {};
  for (const e of entries) {
    const name = baseName(e.name);
    if (isJunk(e.name) || mediaKind('', name) !== 'audio') continue;
    try {
      let s = null;
      if (e.method === 0) {
        const start = await dataStart(src, e);
        for (const [hn, tn] of [[AUDIO_HEAD_BYTES, AUDIO_TAIL_BYTES], [AUDIO_RETRY_BYTES, AUDIO_RETRY_BYTES]]) {
          const head = await src.read(start, Math.min(hn, e.size));
          const tl = Math.min(tn, e.size);
          const tail = await src.read(start + e.size - tl, tl);
          s = audioDuration(name, head, tail);
          if (s != null || (hn >= e.size && tn >= e.size)) break;
        }
      } else {
        const all = await readEntry(src, e);
        s = audioDuration(name, all, all);
      }
      if (s != null) out[name] = s;
    } catch {
      /* se ignora ese audio */
    }
  }
  return out;
}
