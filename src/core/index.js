// Punto de entrada: recibe el archivo que sube la persona y devuelve
// las estadísticas, o un error amigable. Todo ocurre en el dispositivo.

import { parseChat } from './parser.js?v=1796434867';
import { computeStats } from './stats.js?v=1796434867';
import { isZip, bytesSource, blobSource, listEntries, pickChatEntry, readEntry, audioDurationsFromZip } from './zip.js?v=1796434867';
import { ChatError, friendlyMessage } from './errors.js?v=1796434867';

export const MAX_FILE_BYTES = 200 * 1024 * 1024; // 200 MB para un .txt suelto o el chat dentro del zip
// Un .zip con multimedia puede pesar varios GB: se lee por pedazos, así que
// el tamaño del zip no importa, solo el del texto del chat que trae adentro.
export const MIN_MESSAGES = 20;

function decodeText(bytes) {
  // Archivos binarios (fotos, PDF...) tienen bytes nulos.
  const head = bytes.subarray(0, 4096);
  if (head.includes(0)) throw new ChatError('UNSUPPORTED_FILE', 'binary');
  let text = new TextDecoder('utf-8').decode(bytes);
  const bad = (text.match(/�/g) || []).length;
  if (bad > 20 && bad > text.length / 1000) {
    // Exportaciones muy viejas pueden venir en Latin-1.
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  return text;
}

/**
 * Lee el chat desde una fuente de bytes (ver zip.js: bytesSource / blobSource).
 * Devuelve { text, audioDurations } — audioDurations solo si el zip trae audios.
 */
export async function readChatSource(src, fileName = '', { durations = true } = {}) {
  if (!src || src.size === 0) throw new ChatError('EMPTY_FILE');
  const head = await src.read(0, 4);
  if (isZip(head)) {
    const entries = await listEntries(src);
    const entry = pickChatEntry(entries);
    if (!entry) throw new ChatError('ZIP_WITHOUT_CHAT');
    if (entry.size > MAX_FILE_BYTES) throw new ChatError('FILE_TOO_LARGE');
    const text = decodeText(await readEntry(src, entry));
    const audioDurations = durations ? await audioDurationsFromZip(src, entries) : {};
    return { text, audioDurations: Object.keys(audioDurations).length ? audioDurations : null };
  }
  if (/\.(zip)$/i.test(fileName)) throw new ChatError('ZIP_UNREADABLE', 'zip without signature');
  if (src.size > MAX_FILE_BYTES) throw new ChatError('FILE_TOO_LARGE');
  return { text: decodeText(await src.read(0, src.size)), audioDurations: null };
}

/** bytes (Uint8Array) + nombre -> texto del chat */
export async function readChatBytes(bytes, fileName = '') {
  if (!bytes || bytes.length === 0) throw new ChatError('EMPTY_FILE');
  return (await readChatSource(bytesSource(bytes), fileName, { durations: false })).text;
}

/**
 * Analiza un chat. Nunca lanza errores: devuelve
 *   { ok: true, chat, stats }  o
 *   { ok: false, code, message: { es, en } }
 * options: { relationship, now }
 */
export async function analyzeChat(bytes, fileName = '', options = {}) {
  if (!bytes || bytes.length === 0) return analyzeSource(null, fileName, options);
  return analyzeSource(bytesSource(bytes), fileName, options);
}

/** Igual que analyzeChat, pero con una fuente que se lee por pedazos. */
export async function analyzeSource(src, fileName = '', options = {}) {
  try {
    const { text, audioDurations } = await readChatSource(src, fileName);
    const chat = parseChat(text);
    const real = chat.messages.filter((m) => m.type !== 'system' && m.type !== 'call');
    if (chat.participants.length < 2) throw new ChatError(real.length ? 'ONE_PERSON' : 'NOT_A_CHAT');
    if (real.length < MIN_MESSAGES) throw new ChatError('TOO_FEW_MESSAGES');
    const stats = computeStats(chat, { ...options, audioDurations });
    return { ok: true, chat, stats };
  } catch (err) {
    const code = err instanceof ChatError ? err.code : 'NOT_A_CHAT';
    return {
      ok: false,
      code,
      message: { es: friendlyMessage(code, 'es'), en: friendlyMessage(code, 'en') },
      detail: err && (err.detail || err.message), // solo para depurar
    };
  }
}

/** Para el navegador: recibe un File del <input type="file">. */
// Nunca carga el archivo entero: lee solo los pedazos que necesita.
export async function analyzeFile(file, options = {}) {
  return analyzeSource(blobSource(file), file.name, options);
}
