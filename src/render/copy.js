// Textos de las slides y el libro, en español e inglés, adaptados al tipo
// de relación: 'pareja' | 'familia' | 'amistad' | 'grupo'.

const LOCALE = { es: 'es-CO', en: 'en-US' };

export function formatters(lang, { yearUnknown = false } = {}) {
  const loc = LOCALE[lang] || LOCALE.es;
  const num = (n) => Number(n ?? 0).toLocaleString(loc);
  const date = (iso, opts = yearUnknown ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }) =>
    iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString(loc, { ...opts, timeZone: 'UTC' }) : '';
  const hour = (h) =>
    new Date(Date.UTC(2024, 0, 1, h)).toLocaleTimeString(loc, { hour: 'numeric', timeZone: 'UTC' }).replace(/\s/g, ' ');
  const time = (hhmm) => {
    if (!hhmm) return '';
    const [h, m] = hhmm.split(':').map(Number);
    return new Date(Date.UTC(2024, 0, 1, h, m))
      .toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
      .replace(/\s/g, ' ');
  };
  const duration = (min) => {
    if (min == null) return '—';
    if (min < 1) return lang === 'en' ? `${Math.max(1, Math.round(min * 60))} sec` : `${Math.max(1, Math.round(min * 60))} seg`;
    if (min < 60) return `${num(Math.round(min))} min`;
    return `${num(Math.round(min / 6) / 10)} h`;
  };
  const years = (days) => {
    const y = days / 365.25;
    if (y >= 1) {
      const r = Math.round(y * 2) / 2; // de medio año en medio año
      const n = Number.isInteger(r) ? num(r) : num(r);
      if (lang === 'en') return `${n} ${r === 1 ? 'year' : 'years'}`;
      return `${n} ${r === 1 ? 'año' : 'años'}`;
    }
    const m = Math.max(1, Math.round(days / 30.4));
    if (lang === 'en') return `${m} ${m === 1 ? 'month' : 'months'}`;
    return `${m} ${m === 1 ? 'mes' : 'meses'}`;
  };
  // Tiempo de audio: "22 h 48 min", "12 min", "45 s"; con seconds:true "11 min 3 s".
  const talk = (sec, { seconds = false } = {}) => {
    sec = Math.round(sec || 0);
    if (sec < 60) return `${sec} s`;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h) return m ? `${num(h)} h ${m} min` : `${num(h)} h`;
    return seconds && s ? `${m} min ${s} s` : `${Math.round(sec / 60)} min`;
  };
  return { num, date, hour, time, duration, years, talk };
}

/** Nombre corto para mostrar: "Andrés Gómez Ruiz" -> "Andrés". */
export function shortNames(participants, overrides = {}) {
  const firsts = participants.map((p) => overrides[p] || p.split(/\s+/)[0]);
  return Object.fromEntries(
    participants.map((p, i) => {
      const dup = firsts.filter((f) => f === firsts[i]).length > 1;
      return [p, overrides[p] || (dup ? p : firsts[i])];
    }),
  );
}

// "te amo" se dice distinto según la relación
const LOVE_WORD = {
  es: { pareja: 'te amo', familia: 'te quiero', amistad: 'te quiero', grupo: 'las amo' },
  en: { pareja: 'I love you', familia: 'I love you', amistad: 'love you', grupo: 'love you all' },
};

const T = {
  es: {
    brand: 'Love Wrapped by MAVA',
    coverKicker: (rel) => ({ pareja: 'Nuestra historia', familia: 'Nuestra historia', amistad: 'Nuestra amistad', grupo: 'Nuestro grupo' })[rel],
    coverLine: (span, total) => `${span} · ${total} mensajes`,
    firstTitle: 'Todo empezó con un mensaje',
    firstWhen: (date, time) => `${date} · ${time}`,
    loveTitle: (rel) => `Nos dijimos “${LOVE_WORD.es[rel]}”`,
    times: 'veces',
    loveWinner: (name, diff) => (diff > 0 ? `${name} ganó por ${diff}` : 'Empate perfecto'),
    ritualsTitle: 'Nuestros rituales',
    ourHour: 'Nuestra hora',
    ourHourNote: (count) => `cuando más nos escribimos`,
    morning: (name, pct) => `${name} dice buenos días primero`,
    morningNote: (pct) => `${pct} de cada 10 mañanas`,
    streak: (n) => `${n} días seguidos`,
    streakNote: 'sin dejar de hablarnos',
    hourMood: (h) => (h >= 20 || h < 5 ? 'Somos de noche 🌙' : h < 12 ? 'Somos de mañana ☀️' : 'Somos de tarde ☕'),
    morningKicker: 'Buenos días',
    morningFirst: 'dice buenos días primero',
    morningTie: 'Nos turnamos los buenos días',
    streakDays: 'días seguidos',
    recordMsgs: 'mensajes en un solo día',
    recordTimes: (n) => `${n} veces más que un día normal`,
    replyOther: (name, d) => `${name}: ${d}`,
    emojiNote: 'Lo que no cabe en palabras',
    letterTeaser: '✉️ P. D. Hay una carta escrita solo para ustedes.',
    onlyUsTitle: 'Solo nosotros entendemos',
    onlyOursTitle: 'Esto es solo nuestro',
    stoneKicker: 'Una idea para ustedes',
    stoneTitle: 'Su historia, para llevarla puesta',
    stoneWhy: { anniv: (m) => `La piedra de su aniversario · ${m}`, birth: (m) => `La piedra de tu persona favorita · ${m}`, start: (m) => `La piedra del mes en que empezó su historia · ${m}` },
    stoneCta: 'Envíanos esta imagen por DM y hagámosla realidad ✨',
    stoneIllustrative: 'Imagen ilustrativa',
    jokes: 'Nuestras palabras',
    favEmoji: 'Emoji favorito',
    thermoTitle: 'El termómetro',
    loveTemp: 'Temperatura del amor',
    drama: 'Nivel de drama',
    dramaNote: (score) => (score <= 3 ? 'Paz y amor' : score <= 6 ? 'Un poquito de picante' : 'Telenovela de las 9'),
    sorryNote: (name) => `${name} pide perdón primero`,
    sorryKicker: 'Las paces',
    sorryTitle: '¿Quién pidió más perdón?',
    sorryTimes: (n) => `pidió perdón ${n} veces`,
    sorryTie: 'Empate',
    sorryNote2: (rel) => (rel === 'pareja' ? 'Y aun así, siempre vuelven a escogerse 💛' : 'Y aun así, siempre hacen las paces 💛'),
    merry: (rel) => ({ pareja: 'Feliz Navidad, mi amor', familia: 'Feliz Navidad', amistad: 'Feliz Navidad, amiga', grupo: 'Feliz Navidad, chicas' })[rel],
    // Libro
    bookTitle: 'El libro de nuestra historia',
    bookIntro: (total, span, first) =>
      `Esta es la historia de ${total} mensajes. ${span} de “buenos días”, de bromas que solo nosotros entendemos, de esperas y de respuestas. Empezó el ${first}, y todavía la estamos escribiendo.`,
    inNumbers: 'En números',
    numbersHeading: 'Lo que cabe en un chat',
    totalMessages: 'mensajes',
    daysTalking: 'días hablando',
    perDay: 'mensajes al día, en promedio',
    whoWrites: 'Quién escribe más',
    writesMore: (name) => `${name} escribe más`,
    writesTie: 'Escriben casi lo mismo',
    ofMessages: 'de los mensajes',
    bestMonth: 'EL MES QUE MÁS HABLAMOS',
    monthMsgs: (n) => `${n} mensajes`,
    daysSummary: (d, m) => `${d} días, ${m} mensajes`,
    hoursTitle: 'Nuestras horas',
    hoursNote: (h) => `Nuestra hora favorita: ${h}`,
    yearsTitle: 'Mes a mes',
    yearsNote: 'Cada barra es un mes de mensajes.',
    daysTitle: 'Día a día',
    ourPhotos: 'Nuestras fotos',
    daysNote: 'Cada barra es un día de mensajes.',
    recordTitle: 'El día que más hablamos',
    recordNote: (n) => `${n} mensajes en un solo día.`,
    streakTitle: 'La racha más larga',
    streakRange: (a, b) => `del ${a} al ${b}`,
    replyTitle: 'Quién responde más rápido',
    replyTypical: 'normalmente responde en',
    emojisTitle: 'Nuestros emojis',
    jokesTitle: 'Esto es solo nuestro',
    jokesNote: 'Lo que nadie más entendería.',
    jokesTitleWords: 'Solo nuestro',
    emojisWordsTitle: 'Nuestro idioma',
    jokesNoteWords: 'Palabras que casi nadie más usa.',
    mediaTitle: 'Fotos, notas de voz y risas',
    photos: 'fotos',
    voice: 'notas de voz',
    stickers: 'stickers',
    laughs: 'risas (jajaja)',
    mostPhotos: (n) => `${n} manda más fotos`,
    mostVoice: (n) => `${n} manda más notas de voz`,
    mostLaughs: (n) => `${n} se ríe más`,
    albumKicker: 'Nuestro álbum',
    albumLine: 'Si nuestra historia fuera un álbum, tendría',
    photosWord: 'fotos',
    camera: (n) => `📸 La cámara siempre la tiene ${n}`,
    voiceKicker: 'Preferimos escucharnos',
    voiceWord: 'notas de voz',
    mic: (n) => `🎙️ El micrófono es de ${n}`,
    voiceListening: 'escuchándonos',
    micTime: (n, d) => `🎙️ El micrófono es de ${n}: ${d}`,
    longestVoice: (n, d) => `🎧 La más larga: ${d}, de ${n}`,
    voiceTimeBook: (d) => `${d} escuchándonos`,
    talksMore: (n) => `${n} habla más`,
    laughKicker: 'Nos hicimos reír',
    laughWord: 'veces',
    laughWho: (n) => `😂 A ${n} todo le da risa`,
    laughSyllable: 'ja',
    mostPhotosShort: (n) => `${n} manda más`,
    letterTitle: 'Una carta para ustedes',
    letterFallback: (names, span, total, first) =>
      `${names.join(', ')}:\n\nEsta historia empezó el ${first}. Desde entonces pasaron ${span} y ${total} mensajes: buenos días, esperas, risas y conversaciones que solo ustedes entienden.\n\nOjalá este libro les recuerde lo bonito de lo cotidiano, y que la historia siga escribiéndose como hasta ahora: un mensaje a la vez.\n\nFeliz Navidad.`,
    letterSample:
      'Aquí irá la carta escrita especialmente para ustedes, a partir de su historia. (Texto de ejemplo para el diseño.)',
    endLine: 'Y la historia sigue.',
    madeWith: 'Hecho con amor por',
    privacy: 'Este libro se creó sin que su chat saliera del celular.',
  },
  en: {
    brand: 'Love Wrapped by MAVA',
    coverKicker: (rel) => ({ pareja: 'Our story', familia: 'Our story', amistad: 'Our friendship', grupo: 'Our group' })[rel],
    coverLine: (span, total) => `${span} · ${total} messages`,
    firstTitle: 'It all started with a message',
    firstWhen: (date, time) => `${date} · ${time}`,
    loveTitle: (rel) => `We said “${LOVE_WORD.en[rel]}”`,
    times: 'times',
    loveWinner: (name, diff) => (diff > 0 ? `${name} won by ${diff}` : 'A perfect tie'),
    ritualsTitle: 'Our rituals',
    ourHour: 'Our hour',
    ourHourNote: () => 'when we text the most',
    morning: (name) => `${name} says good morning first`,
    morningNote: (pct) => `${pct} out of 10 mornings`,
    streak: (n) => `${n} days in a row`,
    streakNote: 'without missing a day',
    hourMood: (h) => (h >= 20 || h < 5 ? 'We are night owls 🌙' : h < 12 ? 'We are morning people ☀️' : 'We are afternoon people ☕'),
    morningKicker: 'Good morning',
    morningFirst: 'says good morning first',
    morningTie: 'We take turns saying good morning',
    streakDays: 'days in a row',
    recordMsgs: 'messages in a single day',
    recordTimes: (n) => `${n} times more than a normal day`,
    replyOther: (name, d) => `${name}: ${d}`,
    emojiNote: 'What words can’t hold',
    letterTeaser: '✉️ P.S. There’s a letter written just for you.',
    onlyUsTitle: 'Only we get it',
    onlyOursTitle: 'This is only ours',
    stoneKicker: 'An idea for you',
    stoneTitle: 'Your story, to wear',
    stoneWhy: { anniv: (m) => `Your anniversary stone · ${m}`, birth: (m) => `Your favorite person’s stone · ${m}`, start: (m) => `The stone of the month your story began · ${m}` },
    stoneCta: 'Send us this image by DM and let’s make it real ✨',
    stoneIllustrative: 'Illustrative image',
    jokes: 'Our words',
    favEmoji: 'Favorite emoji',
    thermoTitle: 'The thermometer',
    loveTemp: 'Love temperature',
    drama: 'Drama level',
    dramaNote: (score) => (score <= 3 ? 'Peace and love' : score <= 6 ? 'A little spicy' : 'Prime-time soap opera'),
    sorryNote: (name) => `${name} apologizes first`,
    sorryKicker: 'Making up',
    sorryTitle: 'Who said sorry the most?',
    sorryTimes: (n) => `said sorry ${n} times`,
    sorryTie: 'It’s a tie',
    sorryNote2: (rel) => (rel === 'pareja' ? 'And still, you always choose each other again 💛' : 'And still, you always make up 💛'),
    merry: (rel) => ({ pareja: 'Merry Christmas, my love', familia: 'Merry Christmas', amistad: 'Merry Christmas, bestie', grupo: 'Merry Christmas, girls' })[rel],
    bookTitle: 'The book of our story',
    bookIntro: (total, span, first) =>
      `This is the story of ${total} messages. ${span} of good mornings, of jokes only we understand, of waiting and replying. It began on ${first}, and we are still writing it.`,
    inNumbers: 'In numbers',
    numbersHeading: 'What fits in a chat',
    totalMessages: 'messages',
    daysTalking: 'days talking',
    perDay: 'messages a day, on average',
    whoWrites: 'Who texts more',
    writesMore: (name) => `${name} texts more`,
    writesTie: 'You text almost the same',
    ofMessages: 'of the messages',
    bestMonth: 'THE MONTH WE TALKED MOST',
    monthMsgs: (n) => `${n} messages`,
    daysSummary: (d, m) => `${d} days, ${m} messages`,
    hoursTitle: 'Our hours',
    hoursNote: (h) => `Our favorite hour: ${h}`,
    yearsTitle: 'Month by month',
    yearsNote: 'Each bar is a month of messages.',
    daysTitle: 'Day by day',
    ourPhotos: 'Our photos',
    daysNote: 'Each bar is a day of messages.',
    recordTitle: 'The day we talked the most',
    recordNote: (n) => `${n} messages in a single day.`,
    streakTitle: 'Our longest streak',
    streakRange: (a, b) => `from ${a} to ${b}`,
    replyTitle: 'Who replies faster',
    replyTypical: 'usually replies in',
    emojisTitle: 'Our emojis',
    jokesTitle: 'This is only ours',
    jokesNote: 'What nobody else would get.',
    jokesTitleWords: 'Only ours',
    emojisWordsTitle: 'Our language',
    jokesNoteWords: 'Words almost nobody else uses.',
    mediaTitle: 'Photos, voice notes and laughs',
    photos: 'photos',
    voice: 'voice notes',
    stickers: 'stickers',
    laughs: 'laughs (haha)',
    mostPhotos: (n) => `${n} sends more photos`,
    mostVoice: (n) => `${n} sends more voice notes`,
    mostLaughs: (n) => `${n} laughs more`,
    albumKicker: 'Our album',
    albumLine: 'If our story were an album, it would have',
    photosWord: 'photos',
    camera: (n) => `📸 ${n} always has the camera`,
    voiceKicker: 'We like hearing each other',
    voiceWord: 'voice notes',
    mic: (n) => `🎙️ The mic belongs to ${n}`,
    voiceListening: 'listening to each other',
    micTime: (n, d) => `🎙️ The mic belongs to ${n}: ${d}`,
    longestVoice: (n, d) => `🎧 The longest: ${d}, by ${n}`,
    voiceTimeBook: (d) => `${d} listening to each other`,
    talksMore: (n) => `${n} talks more`,
    laughKicker: 'We made each other laugh',
    laughWord: 'times',
    laughWho: (n) => `😂 ${n} laughs at everything`,
    laughSyllable: 'ha',
    mostPhotosShort: (n) => `${n} sends more`,
    letterTitle: 'A letter for you',
    letterFallback: (names, span, total, first) =>
      `${names.join(', ')}:\n\nThis story began on ${first}. Since then, ${span} and ${total} messages have gone by: good mornings, waiting, laughter and conversations only you understand.\n\nMay this book remind you how beautiful the everyday can be, and may the story keep being written just like this: one message at a time.\n\nMerry Christmas.`,
    letterSample: 'Here goes the letter written especially for you, from your story. (Sample text for the design.)',
    endLine: 'And the story goes on.',
    madeWith: 'Made with love by',
    privacy: 'This book was made without your chat ever leaving your phone.',
  },
};

export function copy(lang = 'es') {
  return T[lang] || T.es;
}

