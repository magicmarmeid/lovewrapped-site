// Lector del texto de un chat exportado de WhatsApp.
//
// Soporta los formatos de iPhone y Android, en español e inglés,
// con reloj de 12 o 24 horas y fecha día/mes, mes/día o año-mes-día.
//
//   iPhone:  [25/12/23, 21:41:05] Ana: hola
//            [12/25/23, 9:41:05 PM] Ana: hi
//   Android: 25/12/23, 21:41 - Ana: hola
//            12/25/23, 9:41 p. m. - Ana: hola
//
// Este archivo no usa nada del navegador ni de Node: funciona en ambos.
// Nunca envía nada a ningún lado.

import {
  MEDIA_PATTERNS,
  DELETED_PATTERNS,
  EDITED_SUFFIX,
  CALL_PATTERNS,
  SYSTEM_PATTERNS,
  MEDIA_LINE,
  CALL_LINE,
  ATTACH_LINE,
  ATTACH_ANDROID_LINE,
  mediaKind,
} from './lexicon.js?v=1796434867';
import { ChatError } from './errors.js?v=1796434867';

// Caracteres invisibles que WhatsApp mete al principio de líneas y nombres.
const INVISIBLE = /[​-‏‪-‮⁠-⁩\uFEFF]/g;
// Espacios "raros" (no separables, finos) que aparecen antes de AM/PM.
const ODD_SPACES = /[   \u202F　]/g;

const DATE = String.raw`(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4})`;
const TIME = String.raw`(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?`;
const AMPM = String.raw`([ap]\.?\s?m\.?)`;

const IOS_HEADER = new RegExp(
  String.raw`^\[${DATE},?\s+${TIME}\s*${AMPM}?\]\s?([\s\S]*)$`,
  'i',
);
const ANDROID_HEADER = new RegExp(
  String.raw`^${DATE},?\s+${TIME}\s*${AMPM}?\s+[-–—]\s+([\s\S]*)$`,
  'i',
);

// Formato viejo (algunas exportaciones antiguas): "6:08 PM 5 de Ago - Nombre: mensaje".
// Hora primero, mes con nombre y, a veces, sin año.
const MONTHS = {
  ene: 1, enero: 1, jan: 1, january: 1, feb: 2, febrero: 2, february: 2, mar: 3, marzo: 3, march: 3,
  abr: 4, abril: 4, apr: 4, april: 4, may: 5, mayo: 5, jun: 6, junio: 6, june: 6, jul: 7, julio: 7, july: 7,
  ago: 8, agosto: 8, aug: 8, august: 8, sep: 9, sept: 9, septiembre: 9, setiembre: 9, september: 9,
  oct: 10, octubre: 10, october: 10, nov: 11, noviembre: 11, november: 11, dic: 12, diciembre: 12, dec: 12, december: 12,
};
const TIME_FIRST_HEADER = new RegExp(
  String.raw`^${TIME}\s*${AMPM}?,?\s+(\d{1,2})\s+(?:de\s+)?([A-Za-zÁÉÍÓÚáéíóú]{3,10})\.?(?:,?\s+(?:de\s+)?(\d{4}))?\s+[-–—]\s+([\s\S]*)$`,
  'i',
);

const AUTHOR_SPLIT = /^([^\n]{1,80}?):(?: |$)([\s\S]*)$/;

function cleanLine(line) {
  return line.replace(ODD_SPACES, ' ').replace(/^[\s​-‏‪-‮⁦-⁩\uFEFF]+/, '');
}

function cleanAuthor(name) {
  return name
    .replace(INVISIBLE, '')
    .replace(ODD_SPACES, ' ')
    .replace(/^~\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchHeader(line) {
  let m = IOS_HEADER.exec(line);
  if (m) return { m, platform: 'ios' };
  m = ANDROID_HEADER.exec(line);
  if (m) return { m, platform: 'android' };
  m = TIME_FIRST_HEADER.exec(line);
  if (m) {
    const month = MONTHS[m[6].toLowerCase()];
    if (!month) return null;
    const [, hh, mi, ss, ampm, day, , year, rest] = m;
    // Lo dejamos con la misma forma que los otros: a = día, b = mes, c = año (o vacío).
    return { m: [m[0], day, String(month), year || '', hh, mi, ss, ampm, rest], platform: 'android', named: true };
  }
  return null;
}

// Decide si las fechas son día/mes, mes/día o año/mes/día.
function detectDateOrder(entries, textHints) {
  if (entries.filter((e) => e.named).length > entries.length / 2) return { order: 'DMY', guessed: false };
  const yearFirst = entries.filter((e) => e.a.length === 4).length;
  if (yearFirst > entries.length / 2) return { order: 'YMD', guessed: false };

  let aOver12 = 0;
  let bOver12 = 0;
  for (const e of entries) {
    if (+e.a > 12) aOver12++;
    if (+e.b > 12) bOver12++;
  }
  if (aOver12 && !bOver12) return { order: 'DMY', guessed: false };
  if (bOver12 && !aOver12) return { order: 'MDY', guessed: false };
  if (aOver12 && bOver12) {
    return { order: aOver12 >= bOver12 ? 'DMY' : 'MDY', guessed: true };
  }

  // Todos los días son <= 12: no se puede saber solo mirando un número.
  // Elegimos el orden en el que las fechas avanzan en el tiempo sin saltos
  // hacia atrás (un chat siempre va en orden cronológico).
  const backwards = (order) => {
    let n = 0;
    let prev = 0;
    for (const e of entries) {
      const d = order === 'DMY' ? +e.a : +e.b;
      const mo = order === 'DMY' ? +e.b : +e.a;
      const key = normYear(e.c) * 10000 + mo * 100 + d;
      if (key < prev) n++;
      prev = key;
    }
    return n;
  };
  const dmy = backwards('DMY');
  const mdy = backwards('MDY');
  if (dmy < mdy) return { order: 'DMY', guessed: true };
  if (mdy < dmy) return { order: 'MDY', guessed: true };
  // Empate total (chat de un solo mes): usamos pistas del idioma.
  return { order: textHints.english && !textHints.spanish ? 'MDY' : 'DMY', guessed: true };
}

function normYear(y) {
  const n = +y;
  return y.length <= 2 ? 2000 + n : n;
}

function to24h(h, ampm) {
  let hour = +h;
  if (!ampm) return hour;
  const pm = /^p/i.test(ampm);
  if (hour === 12) hour = 0;
  return pm ? hour + 12 : hour;
}

const pad = (n) => String(n).padStart(2, '0');

function classify(author, text, hadMarker) {
  if (!author) return 'system';
  const t = text.trim();
  if (DELETED_PATTERNS.some((p) => p.test(t))) return 'deleted';
  if (MEDIA_PATTERNS.some((p) => p.test(t))) return 'media';
  if (hadMarker && CALL_PATTERNS.some((p) => p.test(t))) return 'call';
  if (hadMarker && SYSTEM_PATTERNS.some((p) => p.test(t))) return 'system';
  if (CALL_PATTERNS.some((p) => p.test(t)) && t.length < 60) return 'call';
  return 'text';
}

/**
 * Convierte el texto exportado en una lista de mensajes.
 * Lanza ChatError('NOT_A_CHAT') si no reconoce el formato.
 */
export function parseChat(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new ChatError('EMPTY_FILE');
  }
  const lines = rawText.replace(/^\uFEFF/, '').split(/\r\n|\r|\n|\u2028/);

  const entries = [];
  let ignoredLeading = 0;
  for (const raw of lines) {
    const line = cleanLine(raw);
    const h = line ? matchHeader(line) : null;
    if (h) {
      const [, a, b, c, hh, mi, ss, ampm, rest] = h.m;
      entries.push({ a, b, c, hh, mi, ss, ampm, rest, platform: h.platform, named: !!h.named });
    } else if (entries.length) {
      entries[entries.length - 1].rest += '\n' + raw.replace(ODD_SPACES, ' ');
    } else if (raw.trim()) {
      ignoredLeading++;
    }
  }

  if (entries.length < 2) throw new ChatError('NOT_A_CHAT', 'no headers found');
  // Si casi ninguna línea parece de WhatsApp, no es un chat.
  const nonEmpty = lines.filter((l) => l.trim()).length;
  if (entries.length / nonEmpty < 0.2) throw new ChatError('NOT_A_CHAT', 'few headers');

  const sample = entries.slice(0, 400).map((e) => e.rest).join(' ').toLowerCase();
  const hints = {
    spanish:
      entries.some((e) => e.ampm && e.ampm.includes('.')) ||
      /cifrad|mensajes|llamada|omitid|\b(que|para|hola|bueno)\b/.test(sample),
    english: /encrypted|omitted|\b(the|and|you|what)\b/.test(sample),
  };
  const { order, guessed } = detectDateOrder(entries, hints);

  // Sin año en el archivo: lo deducimos. Avanza un año cada vez que el mes "retrocede"
  // y el último mensaje cae en el año actual (o el anterior si su fecha aún no llega).
  // Como no es seguro, las historias no muestran el año (format.yearUnknown).
  const noYear = entries.filter((e) => !e.c).length > entries.length / 2;
  if (noYear) {
    let wraps = 0;
    let prev = 0;
    const bumps = entries.map((e) => {
      const mo = +e.b;
      if (!e.c && mo >= 1 && mo <= 12) {
        if (prev && mo < prev) wraps++;
        prev = mo;
      }
      return wraps;
    });
    const now = new Date();
    const last = entries[entries.length - 1];
    const lastNotYet = +last.b > now.getMonth() + 1 || (+last.b === now.getMonth() + 1 && +last.a > now.getDate());
    const lastYear = now.getFullYear() - (lastNotYet ? 1 : 0);
    entries.forEach((e, i) => {
      if (!e.c) e.c = String(lastYear - (wraps - bumps[i]));
    });
  }

  const platformCount = { ios: 0, android: 0 };
  let ampmCount = 0;
  const messages = [];
  let invalid = 0;

  for (const e of entries) {
    platformCount[e.platform]++;
    if (e.ampm) ampmCount++;

    let year, month, day;
    if (order === 'YMD') [year, month, day] = [normYear(e.a), +e.b, +e.c];
    else if (order === 'DMY') [year, month, day] = [normYear(e.c), +e.b, +e.a];
    else [year, month, day] = [normYear(e.c), +e.a, +e.b];
    const hour = to24h(e.hh, e.ampm);
    const minute = +e.mi;
    const second = e.ss ? +e.ss : 0;

    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
      invalid++;
      // Probablemente era texto del mensaje anterior que parecía una fecha.
      if (messages.length) messages[messages.length - 1].text += '\n' + e.rest;
      continue;
    }

    // Guardamos la hora "tal cual" la muestra el teléfono, sin zonas horarias.
    const ts = Date.UTC(year, month - 1, day, hour, minute, second);

    let author = null;
    let text = e.rest;
    const split = AUTHOR_SPLIT.exec(e.rest);
    if (split) {
      author = cleanAuthor(split[1]);
      text = split[2];
      if (!author) author = null;
    }
    const hadMarker = /^[\u200E‏‪-‮]/.test(text);
    text = text.replace(/^[\u200E‏‪-‮]+/, '');
    let edited = false;
    if (EDITED_SUFFIX.test(text)) {
      edited = true;
      text = text.replace(EDITED_SUFFIX, '');
    }
    text = text.replace(INVISIBLE, '').trimEnd();

    // Quitar las líneas que son marcas de multimedia y anotar de qué tipo eran.
    // Si queda texto (una foto con descripción), el mensaje sigue siendo texto.
    let media = null;
    let file = null;
    let callLines = 0;
    if (author) {
      const keep = [];
      for (const line of text.split('\n')) {
        let mm;
        // Una línea de llamada solo cuenta si el mensaje entero es de llamada
        // o venía marcado por el iPhone (no "llamada perdida jaja" escrito a mano).
        if (CALL_LINE.test(line.trim()) && (hadMarker || text.split('\n').every((l) => CALL_LINE.test(l.trim()) || !l.trim()))) callLines++;
        else if ((mm = MEDIA_LINE.exec(line))) media = media || mediaKind(mm[1]);
        else if ((mm = ATTACH_LINE.exec(line)) || (mm = ATTACH_ANDROID_LINE.exec(line))) {
          media = media || mediaKind('', mm[1]);
          file = file || mm[1].trim();
        }
        else keep.push(line);
      }
      if (media || callLines) text = keep.join('\n').trim();
    }

    messages.push({
      marked: hadMarker,
      ts,
      date: `${year}-${pad(month)}-${pad(day)}`,
      hour,
      author,
      text,
      type: media && !text ? 'media' : callLines && !text ? 'call' : classify(author, text, hadMarker),
      edited,
    });
    const last = messages[messages.length - 1];
    if (last.type === 'media') last.media = media || 'other';
    else if (media) last.media = media;
    if (file) last.file = file; // nombre del archivo adjunto (solo en exportaciones con multimedia)
  }

  // Un "autor" cuyos mensajes TODOS llevan la marca invisible de iPhone
  // no es una persona: es el nombre del grupo anunciando cambios.
  const unmarked = new Set(messages.filter((m) => m.author && !m.marked).map((m) => m.author));
  for (const m of messages) {
    if (m.author && !unmarked.has(m.author) && m.type === 'text') m.type = 'system';
    delete m.marked;
  }

  // Participantes = quienes enviaron mensajes reales (no del sistema).
  const counts = new Map();
  for (const m of messages) {
    if (m.type === 'system' || m.type === 'call') continue;
    counts.set(m.author, (counts.get(m.author) || 0) + 1);
  }
  const participants = [...counts.entries()]
    .sort((x, y) => y[1] - x[1])
    .map(([name]) => name);
  // Un "autor" que solo tiene mensajes de sistema (el nombre del grupo
  // en iPhone) se marca como sistema.
  const real = new Set(participants);
  for (const m of messages) if (m.author && !real.has(m.author)) m.type = 'system';

  return {
    messages,
    participants,
    format: {
      platform: platformCount.ios >= platformCount.android ? 'ios' : 'android',
      dateOrder: order,
      dateOrderGuessed: guessed,
      clock: ampmCount > entries.length / 2 ? '12h' : '24h',
      yearUnknown: noYear,
    },
    warnings: { ignoredLeading, invalidDates: invalid },
  };
}
