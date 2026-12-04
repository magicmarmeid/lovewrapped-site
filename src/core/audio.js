// Duración de una nota de voz sin reproducirla: se lee del propio archivo.
//   .opus / .ogg  (WhatsApp hoy): la última "página" Ogg dice cuántas muestras
//                 lleva el audio; a 48.000 muestras por segundo.
//   .m4a / .aac / .mp4 (exportaciones viejas de iPhone): la caja "mvhd" trae
//                 la duración y su escala de tiempo.
// Solo hacen falta el principio y el final del archivo.

// Primero se intenta con poquito; si no alcanza, con más (AUDIO_RETRY_BYTES).
export const AUDIO_HEAD_BYTES = 1024;
export const AUDIO_TAIL_BYTES = 8 * 1024;
export const AUDIO_RETRY_BYTES = 128 * 1024;
const MAX_REASONABLE_SECONDS = 4 * 60 * 60; // 4 h: más que eso es un dato roto

const dv = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);

function indexOf(bytes, ascii, from = 0) {
  const c = [...ascii].map((ch) => ch.charCodeAt(0));
  outer: for (let i = from; i <= bytes.length - c.length; i++) {
    for (let j = 0; j < c.length; j++) if (bytes[i + j] !== c[j]) continue outer;
    return i;
  }
  return -1;
}
function lastIndexOf(bytes, ascii) {
  const c = [...ascii].map((ch) => ch.charCodeAt(0));
  outer: for (let i = bytes.length - c.length; i >= 0; i--) {
    for (let j = 0; j < c.length; j++) if (bytes[i + j] !== c[j]) continue outer;
    return i;
  }
  return -1;
}

/** Ogg Opus: (granule de la última página - pre-skip) / 48000. */
export function opusDuration(head, tail) {
  const h = indexOf(head, 'OpusHead');
  const preSkip = h >= 0 && h + 12 <= head.length ? dv(head).getUint16(h + 10, true) : 0;
  // La última página completa: buscar "OggS" desde el final.
  let p = lastIndexOf(tail, 'OggS');
  const tv = dv(tail);
  while (p >= 0) {
    if (p + 14 <= tail.length) {
      const lo = tv.getUint32(p + 6, true);
      const hi = tv.getUint32(p + 10, true);
      // granule -1 significa "ninguna muestra termina en esta página"
      if (!(lo === 0xffffffff && hi === 0xffffffff)) {
        const samples = hi * 2 ** 32 + lo - preSkip;
        return samples > 0 ? samples / 48000 : null;
      }
    }
    p = lastIndexOf(tail.subarray(0, p), 'OggS');
  }
  return null;
}

/** MP4 / M4A: caja "mvhd" -> duración / escala de tiempo. */
export function mp4Duration(...chunks) {
  for (const b of chunks) {
    const i = indexOf(b, 'mvhd');
    if (i < 0) continue;
    const v = dv(b);
    const version = b[i + 4];
    if (version === 1 && i + 36 <= b.length) {
      const scale = v.getUint32(i + 24, false);
      const dur = v.getUint32(i + 28, false) * 2 ** 32 + v.getUint32(i + 32, false);
      return scale ? dur / scale : null;
    }
    if (i + 24 <= b.length) {
      const scale = v.getUint32(i + 16, false);
      const dur = v.getUint32(i + 20, false);
      return scale ? dur / scale : null;
    }
  }
  return null;
}

/** Segundos de audio, o null si no se puede saber. */
export function audioDuration(name, head, tail = head) {
  const ext = (name.match(/\.(\w+)$/) || [])[1]?.toLowerCase();
  let s = null;
  if (ext === 'opus' || ext === 'ogg') s = opusDuration(head, tail);
  else if (ext === 'm4a' || ext === 'aac' || ext === 'mp4') s = mp4Duration(head, tail);
  if (s == null || !Number.isFinite(s) || s <= 0 || s > MAX_REASONABLE_SECONDS) return null;
  return Math.round(s * 10) / 10;
}
