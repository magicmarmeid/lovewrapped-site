// Estadísticas de la relación a partir de los mensajes ya leídos.
// Todo se calcula en el dispositivo. El resultado es un objeto simple
// (sin el chat completo) que alimenta las slides, el PDF y la carta.

import {
  LOVE_REGEX,
  LAUGH_TOKEN,
  STOPWORDS,
  GENERIC_WORDS,
  APOLOGY_REGEX,
  DRAMA_REGEX,
  DRY_REPLIES,
  AFFECTION_EMOJI,
  PLACES,
} from './lexicon.js?v=1796482368';
import { COMMON_ES, COMMON_EN, PROPER_NAMES } from './data/common-words.js?v=1796482368';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
// Una respuesta que tarda más de esto ya no es "responder",
// es empezar una conversación nueva (p. ej. horas después o al día siguiente).
export const MAX_REPLY_GAP_MINUTES = 3 * 60;
export const MORNING_START_HOUR = 5;
export const MORNING_END_HOUR = 12;

/** minúsculas, sin tildes, letras repetidas recortadas ("holaaa" -> "hola") */
export function normalizeText(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function squeeze(word) {
  return word.replace(/(\p{L})\1{2,}/gu, '$1');
}

const LOVE_TEST = new RegExp(LOVE_REGEX.source, 'u'); // sin memoria de posición
// Palabras comunes del idioma: lo que NO es una broma interna.
let COMMON = null;
const CLITICS = /(?:melo|mela|melos|melas|telo|tela|selo|sela|selos|selas|noslo|me|te|se|nos|lo|la|los|las|le|les)$/;
// Terminaciones de verbos y plurales: "amaneciste" -> "amanecer", "gatos" -> "gato".
const ENDINGS = [
  ['asteis', ['ar']], ['isteis', ['er', 'ir']], ['aste', ['ar']], ['iste', ['er', 'ir']],
  ['aron', ['ar']], ['ieron', ['er', 'ir']], ['ando', ['ar']], ['iendo', ['er', 'ir']],
  ['abamos', ['ar']], ['aban', ['ar']], ['abas', ['ar']], ['aba', ['ar']],
  ['iamos', ['er', 'ir']], ['ian', ['er', 'ir']], ['ias', ['er', 'ir']], ['ia', ['er', 'ir']],
  ['aremos', ['ar']], ['eremos', ['er']], ['iremos', ['ir']], ['aras', ['ar']], ['eras', ['er']], ['iras', ['ir']],
  ['ara', ['ar']], ['era', ['er']], ['ira', ['ir']], ['aria', ['ar']], ['eria', ['er']], ['iria', ['ir']],
  ['amos', ['ar']], ['emos', ['er']], ['imos', ['ir']], ['ado', ['ar']], ['ada', ['ar']], ['ados', ['ar']], ['adas', ['ar']],
  ['ido', ['er', 'ir']], ['ida', ['er', 'ir']], ['idos', ['er', 'ir']], ['idas', ['er', 'ir']],
  ['as', ['ar']], ['es', ['er', 'ir']], ['an', ['ar']], ['en', ['er', 'ir', 'ar']], ['e', ['ar', 'er', 'ir']], ['o', ['ar', 'er', 'ir']],
  ['ito', ['o']], ['ita', ['a']], ['itos', ['o']], ['itas', ['a']], ['cito', ['']], ['cita', ['']],
];
function isCommonWord(w) {
  if (!COMMON) COMMON = new Set(`${COMMON_ES} ${COMMON_EN} ${PROPER_NAMES}`.split(' '));
  const has = (x) => x.length >= 2 && COMMON.has(x);
  if (has(w)) return true;
  const forms = [w];
  const noClitic = w.replace(CLITICS, '');
  if (noClitic !== w && noClitic.length >= 2) {
    if (has(noClitic)) return true;
    forms.push(noClitic);
  }
  for (const f of forms) {
    if (f.endsWith('s') && has(f.slice(0, -1))) return true; // plural
    if (f.endsWith('es') && has(f.slice(0, -2))) return true;
    for (const [end, repl] of ENDINGS) {
      if (!f.endsWith(end) || f.length - end.length < 2) continue;
      const stem = f.slice(0, -end.length);
      if (repl.some((r) => has(stem + r))) return true;
    }
  }
  return false;
}
// Abreviaturas de chat que no salen en las listas del idioma.
const CHAT_SLANG = new Set(
  `holi holii holis holaa ola porfa porfis porfavor xfa pls plis plz ahorita ahoritica bno dnd tmb tbn tb msj msjs wpp wsp ntp nd ps pss
  sisas nel simon mor bb bebe bby idk omg btw tbh rn ngl imo wtf lmao jsjs xd pq xq porq dsp despues mñn
  hrs min mins seg porq aki aqui ke kiero kieres tons entons nada nadaa okis okii oki oka okk okok vos`.split(/\s+/),
);

const URL_RE = /\bhttps?:\/\/\S+|\bwww\.\S+/gi;
const WORD_RE = /[\p{L}\p{N}]+(?:'[\p{L}]+)?/gu;
const PICTO_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const NOT_EMOJI = new Set(['©', '®', '™', '‼', '⁉', '↔', '↕']);

const segmenter =
  typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;

export function extractEmojis(text) {
  if (!PICTO_RE.test(text)) return [];
  const out = [];
  const parts = segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);
  for (const g of parts) {
    if (!PICTO_RE.test(g)) continue;
    if (NOT_EMOJI.has(g.replace(/\uFE0F/g, ''))) continue;
    out.push(g);
  }
  return out;
}

function inc(map, key, by = 1) {
  map.set(key, (map.get(key) || 0) + by);
}

function topEntries(map, n) {
  return [...map.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);
}

function argmax(obj) {
  let best = null;
  let bestV = -Infinity;
  let tie = false;
  for (const [k, v] of Object.entries(obj)) {
    if (v > bestV) {
      best = k;
      bestV = v;
      tie = false;
    } else if (v === bestV) tie = true;
  }
  return { name: bestV > 0 ? best : null, value: bestV, tie };
}

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const round1 = (x) => (x == null ? null : Math.round(x * 10) / 10);

function fmtTime(ts) {
  const d = new Date(ts);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/**
 * chat: resultado de parseChat()
 * options.topWords / options.topPhrases: cuántos devolver (por defecto 10)
 */
export function computeStats(chat, options = {}) {
  const topN = options.topWords || 10;
  const people = chat.participants;
  const msgs = chat.messages.filter((m) => m.type !== 'system' && m.type !== 'call');
  const zero = () => Object.fromEntries(people.map((p) => [p, 0]));

  // Nombres de las personas no cuentan como "palabras repetidas".
  const nameWords = new Set();
  for (const p of people) for (const w of normalizeText(p).match(WORD_RE) || []) nameWords.add(w);
  const isBoring = (w) => STOPWORDS.has(w) || GENERIC_WORDS.has(w) || nameWords.has(w);

  const perPerson = zero();
  const byType = { text: 0, media: 0, deleted: 0 };
  const love = zero();
  const laughs = zero();
  const emojiByPerson = Object.fromEntries(people.map((p) => [p, new Map()]));
  const emojiAll = new Map();
  const emojiDisplay = new Map(); // ❤ y ❤️ cuentan igual; se muestra la forma más usada
  const MEDIA_KINDS = ['photo', 'video', 'audio', 'sticker', 'gif', 'document', 'contact', 'other'];
  const media = Object.fromEntries(MEDIA_KINDS.map((k) => [k, zero()]));
  const sorry = zero();
  const drama = zero();
  // Duración de las notas de voz (solo si el zip trae los audios).
  const durations = options.audioDurations || null;
  const voiceSeconds = zero();
  const voiceMeasured = zero();
  let longestVoice = null;
  const dry = zero();
  const shout = zero();
  const affection = zero();
  let textCount = 0;
  const hours = new Array(24).fill(0);
  const weekdays = new Array(7).fill(0); // 0 = domingo
  const days = new Map();
  const months = new Map();
  const wordCounts = new Map();
  const wordDisplay = new Map();
  // Mayúsculas a mitad de frase: "fuimos a Bogotá" -> nombre propio, no broma.
  const midCounts = new Map();
  const capCounts = new Map();
  const phraseCounts = new Map();
  const phraseDisplay = new Map();
  const shortMsgs = new Map(); // mensajes cortos completos que se repiten
  const shortDisplay = new Map();
  const morning = zero();
  let morningDays = 0;
  let lastMorningDate = null;
  const replies = Object.fromEntries(people.map((p) => [p, []]));
  let firstText = null;
  let prev = null;

  for (const m of msgs) {
    perPerson[m.author]++;
    byType[m.type] = (byType[m.type] || 0) + 1;
    hours[m.hour]++;
    weekdays[new Date(m.ts).getUTCDay()]++;
    inc(days, m.date);
    inc(months, m.date.slice(0, 7));

    // ¿Quién escribe primero en la mañana?
    if (m.date !== lastMorningDate && m.hour >= MORNING_START_HOUR) {
      lastMorningDate = m.date;
      if (m.hour < MORNING_END_HOUR) {
        morning[m.author]++;
        morningDays++;
      }
    }

    // Tiempo de respuesta: cuando cambia quien escribe.
    if (prev && prev.author !== m.author) {
      const gap = (m.ts - prev.ts) / MINUTE;
      if (gap >= 0 && gap <= MAX_REPLY_GAP_MINUTES) replies[m.author].push(gap);
    }
    prev = m;

    if (m.media) media[m.media][m.author]++;
    if (durations && m.media === 'audio' && m.file && durations[m.file] != null) {
      const sec = durations[m.file];
      voiceSeconds[m.author] += sec;
      voiceMeasured[m.author]++;
      if (!longestVoice || sec > longestVoice.seconds) longestVoice = { author: m.author, seconds: sec, date: m.date };
    }
    if (m.type !== 'text') continue;
    if (!firstText) firstText = m;

    const norm = normalizeText(m.text.replace(URL_RE, ' '));
    love[m.author] += (norm.match(LOVE_REGEX) || []).length;
    sorry[m.author] += (norm.match(APOLOGY_REGEX) || []).length;
    drama[m.author] += (norm.match(DRAMA_REGEX) || []).length;
    textCount++;
    if (DRY_REPLIES.has(norm)) dry[m.author]++;
    const letters = m.text.replace(/[^\p{L}]/gu, '');
    if (letters.length >= 8 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) shout[m.author]++;

    for (const raw of extractEmojis(m.text)) {
      const e = raw.replace(/\uFE0F/g, '');
      if (AFFECTION_EMOJI.test(e)) affection[m.author]++;
      inc(emojiByPerson[m.author], e);
      inc(emojiAll, e);
      const disp = emojiDisplay.get(e) || new Map();
      inc(disp, raw);
      emojiDisplay.set(e, disp);
    }

    // Palabras y frases (bromas internas).
    const clean = m.text.replace(URL_RE, ' ');
    const rawWords = clean.toLowerCase().match(WORD_RE) || [];
    for (const w of clean.matchAll(WORD_RE)) {
      // Se ignora la primera palabra y la que va después de punto (el celular la pone en mayúscula).
      if (/(^|[.!?¡¿\n]\s*)$/.test(clean.slice(0, w.index))) continue;
      const key = squeeze(normalizeText(w[0]));
      inc(midCounts, key);
      if (/^\p{Lu}\p{Ll}/u.test(w[0])) inc(capCounts, key);
    }
    const tokens = [];
    const shown = [];
    for (const raw of rawWords) {
      const key = squeeze(normalizeText(raw));
      if (LAUGH_TOKEN.test(key)) {
        laughs[m.author]++;
        tokens.push(null); // corta las frases
        shown.push(null);
        continue;
      }
      tokens.push(key);
      shown.push(squeeze(raw));
      if (key.length < 3 || isBoring(key) || /^\d+$/.test(key)) continue;
      inc(wordCounts, key);
      const disp = wordDisplay.get(key) || new Map();
      inc(disp, squeeze(raw));
      wordDisplay.set(key, disp);
    }
    // Mensaje corto completo (2 a 8 palabras): candidato a frase de la pareja.
    const real = tokens.filter(Boolean);
    if (real.length >= 2 && real.length <= 8 && real.some((w) => w.length >= 3 && !isBoring(w)) && !LOVE_TEST.test(real.join(' '))) {
      const key = real.join(' ');
      inc(shortMsgs, key);
      const disp = shortDisplay.get(key) || new Map();
      inc(disp, m.text.trim().slice(0, 80));
      shortDisplay.set(key, disp);
    }
    const seen = new Set(); // una frase cuenta una vez por mensaje
    for (let n = 2; n <= 5; n++) {
      for (let i = 0; i + n <= tokens.length; i++) {
        const gram = tokens.slice(i, i + n);
        if (gram.includes(null)) continue;
        // Necesita al menos una palabra "interesante" y ninguna frase de amor.
        if (!gram.some((w) => w.length >= 3 && !isBoring(w))) continue;
        const phrase = gram.join(' ');
        if (seen.has(phrase) || LOVE_TEST.test(phrase)) continue;
        seen.add(phrase);
        inc(phraseCounts, phrase);
        const disp = phraseDisplay.get(phrase) || new Map();
        inc(disp, shown.slice(i, i + n).join(' '));
        phraseDisplay.set(phrase, disp);
      }
    }
  }

  // ---- Periodo y rachas ----
  const dateList = [...days.keys()].sort();
  const toDay = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  let best = { days: 0, start: null, end: null };
  let runStart = null;
  let runLen = 0;
  let prevDay = null;
  for (const d of dateList) {
    const t = toDay(d);
    if (prevDay !== null && t - prevDay === DAY) runLen++;
    else {
      runStart = d;
      runLen = 1;
    }
    if (runLen > best.days) best = { days: runLen, start: runStart, end: d };
    prevDay = t;
  }
  const firstDate = dateList[0];
  const lastDate = dateList[dateList.length - 1];
  const spanDays = firstDate ? Math.round((toDay(lastDate) - toDay(firstDate)) / DAY) + 1 : 0;

  // ---- Récords ----
  const [recordDate, recordCount] = topEntries(days, 1)[0] || [null, 0];
  let peakHour = 0;
  for (let h = 1; h < 24; h++) if (hours[h] > hours[peakHour]) peakHour = h;

  // ---- Emojis ----
  const showEmoji = (e) => topEntries(emojiDisplay.get(e), 1)[0][0];
  const emojis = {};
  for (const p of people) {
    const top = topEntries(emojiByPerson[p], 5).map(([e, count]) => ({ emoji: showEmoji(e), count }));
    emojis[p] = { favorite: top[0] || null, top };
  }

  // ---- Palabras de ustedes y bromas internas ----
  // Una palabra "de ustedes" no está entre las 20.000 más usadas del idioma
  // (koalita, koala, elocuente), y se repite lo suficiente.
  const minRare = Math.max(5, Math.round(textCount * 0.0003));
  // Nombre propio: casi siempre escrito con mayúscula a mitad de frase.
  const isProper = (w) => {
    const mid = midCounts.get(w) || 0;
    return mid >= 3 && (capCounts.get(w) || 0) >= mid * 0.6;
  };
  const isRare = (w) =>
    w.length >= 3 && !isBoring(w) && !isCommonWord(w) && !CHAT_SLANG.has(w) && !/\d/.test(w) && !PLACES.has(w) && !isProper(w);
  const rare = [...wordCounts.entries()].filter(([w, c]) => c >= minRare && isRare(w)).sort((a, b) => b[1] - a[1]);
  const showWord = (w) => topEntries(wordDisplay.get(w), 1)[0][0];
  const words = rare.slice(0, topN).map(([w, count]) => ({ word: showWord(w), count }));

  // Regla de la fundadora: si una frase con la palabra rara se repite casi
  // tanto como la palabra ("modo koala"), se muestra la frase; si no, la palabra
  // sola ("koalita"). Máximo 3, y solo las que existan: nunca se rellena.
  const picks = [];
  for (const [w, wc] of rare) {
    if (picks.length >= 3) break;
    if (picks.some((p) => ` ${p.key} `.includes(` ${w} `))) continue;
    let best = null;
    for (const [ph, pc] of phraseCounts) {
      const n = ph.split(' ').length;
      if (n < 2 || n > 4 || !` ${ph} `.includes(` ${w} `) || pc < wc * 0.6) continue;
      // La frase no puede empezar ni terminar en palabra vacía ("bueno koalita", "mándenme la").
      const parts = ph.split(' ');
      if (isBoring(parts[0]) || isBoring(parts[parts.length - 1]) || STOPWORDS.has(parts[0]) || STOPWORDS.has(parts[parts.length - 1])) continue;
      if (!best || pc > best[1] || (pc === best[1] && n < best[0].split(' ').length)) best = [ph, pc];
    }
    if (best) picks.push({ key: best[0], text: topEntries(phraseDisplay.get(best[0]), 1)[0][0], count: best[1], kind: 'phrase' });
    else picks.push({ key: w, text: showWord(w), count: wc, kind: 'word' });
  }
  // Frases: mínimo 3 veces; si una frase larga se repite casi tanto como
  // la corta que contiene, nos quedamos con la larga ("te veo en el parque"
  // en vez de "te veo" + "veo en el parque").
  let phrases = [...phraseCounts.entries()].filter(([, c]) => c >= 3);
  phrases.sort((a, b) => b[1] - a[1] || b[0].split(' ').length - a[0].split(' ').length);
  const kept = [];
  const within = (big, small) => ` ${big} `.includes(` ${small} `);
  const pairs = (p) => {
    const w = p.split(' ');
    return w.slice(1).map((x, j) => `${w[j]} ${x}`);
  };
  // Dos frases que comparten dos palabras seguidas, o una palabra
  // "importante" (pancakes, koala...), son variantes de la misma broma.
  const keyWords = (p) => p.split(' ').filter((w) => w.length >= 3 && !isBoring(w));
  const sharesPair = (a, b) => {
    const pb = new Set(pairs(b));
    if (pairs(a).some((x) => pb.has(x))) return true;
    const kb = new Set(keyWords(b));
    return keyWords(a).some((w) => kb.has(w));
  };
  for (const [ph, c] of phrases) {
    const i = kept.findIndex(([k]) => within(ph, k) || within(k, ph) || sharesPair(ph, k));
    if (i < 0) kept.push([ph, c]);
    else if (within(ph, kept[i][0]) && c >= kept[i][1] * 0.75) kept[i] = [ph, c]; // versión más completa
    // si no, es una variante de una frase ya listada: se omite
    if (kept.length >= 40) break;
  }
  // Hasta 40 candidatas: la IA elige después cuáles son bromas internas de
  // verdad (solo se le envían estas frases cortas, nunca mensajes).
  const candidates = kept.map(([p, count]) => ({ phrase: topEntries(phraseDisplay.get(p), 1)[0][0], count }));
  const topPhrases = candidates.slice(0, options.topPhrases || 10);
  const candidateWords = topEntries(wordCounts, 30).map(([w, count]) => ({ word: topEntries(wordDisplay.get(w), 1)[0][0], count }));

  // ---- Respuestas ----
  const responseTime = {};
  for (const p of people) {
    const r = replies[p];
    responseTime[p] = {
      averageMinutes: r.length ? round1(r.reduce((a, b) => a + b, 0) / r.length) : null,
      medianMinutes: round1(median(r)),
      samples: r.length,
    };
  }
  const withAvg = people.filter((p) => responseTime[p].averageMinutes != null);
  // "Quién responde más rápido" usa el tiempo típico (mediana): unas pocas
  // respuestas lentas no deberían cambiar el resultado.
  const fastest = withAvg.length
    ? withAvg.reduce((a, b) => (responseTime[b].medianMinutes < responseTime[a].medianMinutes ? b : a))
    : null;

  const total = msgs.length;
  const sender = argmax(perPerson);
  const lover = argmax(love);
  const starter = argmax(morning);
  const totalLove = Object.values(love).reduce((a, b) => a + b, 0);

  return {
    participants: people,
    yearUnknown: !!chat.format?.yearUnknown, // el archivo no traía año: no lo mostramos
    platform: chat.format?.platform || null, // 'ios' | 'android': de dónde se exportó
    isGroup: people.length > 2,
    period: { firstDate, lastDate, spanDays, activeDays: dateList.length },
    totals: {
      messages: total,
      ...byType,
      perPerson,
      averagePerActiveDay: dateList.length ? round1(total / dateList.length) : 0,
    },
    firstMessage: firstText
      ? { date: firstText.date, time: fmtTime(firstText.ts), author: firstText.author, text: firstText.text }
      : null,
    topSender: {
      name: sender.name,
      count: sender.value,
      share: total ? round1((sender.value / total) * 100) : 0,
      tie: sender.tie,
    },
    love: { total: totalLove, perPerson: love, top: lover.name, tie: lover.tie },
    emojis: {
      perPerson: emojis,
      overall: topEntries(emojiAll, 5).map(([e, count]) => ({ emoji: showEmoji(e), count })),
    },
    peakHour: { hour: peakHour, count: hours[peakHour], histogram: hours },
    weekdays,
    recordDay: { date: recordDate, count: recordCount },
    morningStarter: { perPerson: morning, top: starter.name, tie: starter.tie, daysCounted: morningDays },
    // Bromas internas: aquí solo hay CANDIDATOS. Contar palabras no basta para
    // reconocer una broma; la IA elige entre los mensajes cortos que más se
    // repiten y la persona confirma o edita antes de crear las slides.
    insideJokes: {
      picks: picks.map(({ text, count, kind }) => ({ text, count, kind })),
      repeatedMessages: topEntries(shortMsgs, 30)
        .filter(([, c]) => c >= 3)
        .map(([k, count]) => ({ text: topEntries(shortDisplay.get(k), 1)[0][0], count })),
      words,
      phrases: topPhrases,
      candidates,
      candidateWords,
    },
    laughs: { total: Object.values(laughs).reduce((a, b) => a + b, 0), perPerson: laughs },
    longestStreak: best,
    responseTime: { perPerson: responseTime, fastest },
    monthly: Object.fromEntries([...months.entries()].sort()),
    // Chats cortos (hasta 3 meses): mensajes por día, para dibujar "día a día".
    daily: months.size <= 3 ? Object.fromEntries([...days.entries()].sort()) : null,
    // Multimedia por tipo y persona: "quién manda más fotos / notas de voz / stickers".
    media: Object.fromEntries(
      MEDIA_KINDS.map((k) => {
        const per = media[k];
        const total = Object.values(per).reduce((a, b) => a + b, 0);
        const top = argmax(per);
        return [k, { total, perPerson: per, top: top.name, tie: top.tie }];
      }),
    ),
    // Cuánto tiempo nos escuchamos: null si el chat no trae los audios.
    voiceTime: (() => {
      const measured = sum(voiceMeasured);
      if (!measured) return null;
      const seconds = Math.round(sum(voiceSeconds));
      const perPerson = Object.fromEntries(people.map((p) => [p, Math.round(voiceSeconds[p])]));
      const top = argmax(perPerson);
      return {
        seconds,
        perPerson,
        top: top.name,
        tie: top.tie,
        measured, // cuántas notas tenían archivo legible
        averageSeconds: Math.round(seconds / measured),
        longest: { ...longestVoice, seconds: Math.round(longestVoice.seconds) },
      };
    })(),
    // Termómetros juguetones (1 a 10). Fórmulas fijas: mismo chat, mismo número.
    ...scores({ total, textCount, totalLove, love, affection, sorry, drama, dry, shout, activeDays: dateList.length, spanDays, streak: best.days, people }),
    // "Quién pide perdón más": versión juguetona de las peleas.
    apologies: (() => {
      const top = argmax(sorry);
      return { total: Object.values(sorry).reduce((a, b) => a + b, 0), perPerson: sorry, top: top.name, tie: top.tie };
    })(),
  };
}

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/**
 * Temperatura del amor y nivel de drama, de 1 a 10.
 * Son juguetones: no miden la calidad real de una relación.
 */
function scores(d) {
  const per100 = (x) => (d.textCount ? (x / d.textCount) * 100 : 0);
  const lovePer100 = per100(d.totalLove);
  const affectionPer100 = per100(sum(d.affection));
  const presence = d.spanDays ? d.activeDays / d.spanDays : 0; // 1 = hablan todos los días
  const loveScore = clamp(
    Math.round(
      2 +
        Math.min(3, lovePer100 * 0.75) + // 4 "te amo" por cada 100 mensajes = máximo
        Math.min(2.5, affectionPer100 * 0.25) + // 10 corazones por cada 100 = máximo
        presence * 1.5 +
        Math.min(1, d.streak / 60),
    ),
    1,
    10,
  );

  const per1000 = (x) => (d.textCount ? (x / d.textCount) * 1000 : 0);
  const sorryRate = per1000(sum(d.sorry));
  const dramaRate = per1000(sum(d.drama));
  const dryRate = per1000(sum(d.dry));
  const shoutRate = per1000(sum(d.shout));
  const dramaScore = clamp(
    Math.round(
      1 +
        Math.min(2.5, sorryRate * 0.25) + // 10 perdones por cada 1000 mensajes = máximo
        Math.min(3, dramaRate * 0.6) + // 5 frases de drama por cada 1000 = máximo
        Math.min(2, dryRate * 0.1) + // 20 respuestas secas por cada 1000 = máximo
        Math.min(1.5, shoutRate * 0.3),
    ),
    1,
    10,
  );
  const who = (o) => {
    let best = null;
    for (const p of d.people) if (best === null || o[p] > o[best]) best = p;
    return o[best] > 0 ? best : null;
  };
  return {
    loveTemperature: {
      score: loveScore,
      inputs: { lovePer100: round1(lovePer100), affectionPer100: round1(affectionPer100), presencePct: round1(presence * 100), streak: d.streak },
      affectionPerPerson: d.affection,
    },
    dramaLevel: {
      score: dramaScore,
      inputs: { sorryPer1000: round1(sorryRate), dramaPer1000: round1(dramaRate), dryPer1000: round1(dryRate), shoutPer1000: round1(shoutRate) },
      perPerson: { drama: d.drama, dry: d.dry, shout: d.shout },
      mostDramatic: who(Object.fromEntries(d.people.map((p) => [p, d.drama[p] + d.dry[p] + d.shout[p]]))),
    },
  };
}
