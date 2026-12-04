// Listas de palabras y patrones usados por el lector y las estadísticas.
// Todo en español e inglés. Los textos se comparan ya "normalizados":
// en minúsculas y sin tildes (ver normalizeText en stats.js).

// ---------- Mensajes que no son texto ----------

// Archivos multimedia omitidos (exportación "sin archivos").
export const MEDIA_PATTERNS = [
  /^<?\s*(media omitted|multimedia omitido|archivo omitido|medios omitidos)\s*>?$/i,
  /^(image|imagen|video|audio|sticker|gif|document|documento|contact card|tarjeta de contacto|foto|photo)\s+(omitted|omitida|omitido)$/i,
  /^<attached:\s.*>$/i,
  /^<adjunto:\s.*>$/i,
  /\(file attached\)$/i,
  /\(archivo adjunto\)$/i,
  /^(location|ubicacion|ubicación)\s*:\s*https?:\/\//i,
  /^(live location shared|ubicacion en tiempo real compartida|ubicación en tiempo real compartida)$/i,
  /^(view once|ver una vez)\b.*(omitted|omitid[oa])$/i,
  /^null$/i, // algunas versiones de Android escriben "null" en encuestas/medios
];

// Una LÍNEA que es una marca de multimedia de iPhone, aunque empiece
// con el nombre del archivo: "Contrato.pdf • 3 páginas documento omitido".
export const MEDIA_LINE =
  /^(?:.*?\s)?(imagen|image|foto|photo|video|vídeo|audio|nota de voz|voice message|sticker|gif|documento|document|tarjeta de contacto|contact card|contacto|contact)\s+(omitid[oa]|omitted)\s*$/i;
// Con multimedia: "<adjunto: 00000034-PHOTO-2023-04-15-10-22-11.jpg>"
export const ATTACH_LINE = /^(?:.*?\s)?<(?:attached|adjunto|archivo adjunto):\s*([^>]*)>\s*$/i;
// Android con multimedia: "IMG-20230415-WA0001.jpg (archivo adjunto)"
export const ATTACH_ANDROID_LINE = /^(\S+\.\w{2,5})\s+\((?:file attached|archivo adjunto)\)\s*$/i;

/** ¿De qué tipo es este archivo? photo | video | audio | sticker | gif | document | contact | other */
export function mediaKind(word = '', fileName = '') {
  const w = word.toLowerCase();
  const f = fileName.toLowerCase();
  if (/imagen|image|foto|photo/.test(w) || /photo|img-|\.(jpe?g|heic|png)$/.test(f)) return 'photo';
  if (/v[ií]deo/.test(w) || /video|vid-|\.(mp4|mov|3gp)$/.test(f)) return 'video';
  if (/audio|voz|voice/.test(w) || /audio|ptt-|aud-|\.(opus|m4a|mp3|aac|ogg)$/.test(f)) return 'audio';
  if (/sticker/.test(w) || /sticker|stk-|\.webp$/.test(f)) return 'sticker';
  if (/gif/.test(w) || /gif/.test(f)) return 'gif';
  if (/contact/.test(w) || /\.vcf$/.test(f)) return 'contact';
  if (/document/.test(w) || f) return 'document';
  return 'other';
}

export const DELETED_PATTERNS = [
  /^this message was deleted\.?$/i,
  /^you deleted this message\.?$/i,
  /^se elimin[oó] este mensaje\.?$/i,
  /^eliminaste este mensaje\.?$/i,
  /^mensaje eliminado\.?$/i,
];

// Marca "editado" que WhatsApp agrega al final del texto.
export const EDITED_SUFFIX = /[\s\u200E\u200F]*<(this message was edited|se edit[oó] este mensaje\.?|editado)>\s*$/i;

// Una LÍNEA que es un registro de llamada de iPhone, en cualquiera de sus
// formas: "Llamada de voz", "Llamada sin respuesta", "Videollamada • 12 min",
// "Missed voice call, Tap to call back", "No answer".
export const CALL_LINE =
  /^(?:(?:llamada|videollamada|llamada grupal|missed|voice call|video call|group call)\b[^\n]{0,50}|(?:sin respuesta|no answer|toca para devolver la llamada|tap to call back)\.?|\d+\s*(?:min|seg|sec|s|h|hr)\.?)$/i;

export const CALL_PATTERNS = [
  /^(missed )?(voice|video) call\b/i,
  /^llamada (de voz|de video|perdida)/i,
  /^videollamada( perdida)?\b/i,
  /^(silenced|silenciada) .*call/i,
];

// Mensajes del sistema (cifrado, grupos, cambios de número...).
export const SYSTEM_PATTERNS = [
  /end-to-end encrypted/i,
  /cifrad[oa]s? de extremo a extremo/i,
  /security code (with|changed)/i,
  /c[oó]digo de seguridad/i,
  /created (the |this )?group/i,
  /cre[oó] (el |este )?grupo/i,
  /\b(added|removed|left|joined using)\b/i,
  /\b(añadi[oó]|agreg[oó]|elimin[oó] a|sali[oó]|se uni[oó])\b/i,
  /changed (the|this group's|their phone|to)/i,
  /cambi[oó] (el asunto|la descripci[oó]n|el [ií]cono|su n[uú]mero|a )/i,
  /disappearing messages/i,
  /mensajes temporales/i,
  /is a contact|es un contacto/i,
  /blocked this contact|bloqueaste este contacto|desbloqueaste/i,
  /tap to (learn more|change)|toca para (obtener m[aá]s informaci[oó]n|cambiar)/i,
  /pinned a message|fij[oó] un mensaje/i,
  /waiting for this message|esperando este mensaje/i,
];

// ---------- "Te amo" y variantes ----------
// Se cuentan apariciones dentro de cada mensaje ya normalizado
// (minúsculas, sin tildes). Una sola expresión con alternativas, así
// "te amo mucho" o "i love you" cuentan una vez, nunca doble.
// "te quiero" solo cuenta si NO va seguido de un verbo o de "que"
// ("te quiero contar algo" no es una declaración de amor).
const LOVE_PARTS = [
  'te\\s*a+m+o+',                       // te amo, te amooo, teamo
  'te\\s+adoro+',                       // te adoro
  'l[ao]s\\s+a+m+o+',                    // las amo / los amo (grupos, familia)
  '(?:te|l[ao]s)\\s+(?:quiero+|kiero+)(?!\\s+(?:que\\b|\\p{L}+(?:ar|er|ir)\\b))',
  't\\s?q\\s?m+',                      // tqm
  't\\s?k\\s?m+',                      // tkm
  'i\\s+lo+v+e+\\s+(?:you|u|ya)',      // i love you, i loove u
  'lo+v+e+\\s+(?:you|u|ya)(?:\\s+(?:guys|all))?', // love you, love u, love you guys
  'love\\s+y\\W?all',
  'luv\\s+(?:you|u|ya)',                // luv u
  'ily',
];
export const LOVE_REGEX = new RegExp(
  LOVE_PARTS.map((p) => `\\b(?:${p})\\b`).join('|'),
  'gu',
);

// ---------- Risas ----------
// Se aplica a cada palabra: jaja, jajajaja, jsjs, haha, jeje, lol, xd, kkk
export const LAUGH_TOKEN =
  /^(?:j+[aeis]+(?:j+[aeis]*)+|(?:ha)+h?|(?:he){2,}|(?:ja){2,}|lo+l|lma+o+|x+d+|k{3,})$/i;

// ---------- Palabras vacías (no cuentan como "bromas internas") ----------
const STOP_ES = `a al algo algun alguna algunas alguno algunos alla alli ante antes aqui asi aun aunque bien
bueno buena cada casi como con contra cual cuales cuando cuanto de del desde donde dos e el ella ellas
ello ellos en entre era eran eres es esa esas ese eso esos esta estaba estado estamos estan estar estas
este esto estos estoy fue fuera fueron ha habia han has hasta hay he hoy la las le les lo los mas me
mi mia mio mis mucho muy nada ni no nos nosotros o os otra otro para pero poco por porque pues que
quien se sea ser si sido siempre sin sobre solo son soy su sus tal tambien tan tanto te tenia tengo
ti tiene tienen todo todos tu tus un una uno unos usted va vamos van vas voy y ya yo ok okey okay
oki sii siii nooo q k xq pq porq tb tmb tambn d x tu vos les eh ah oh mmm mm ay jaja jajaja
dale listo bueno pues voy vez ver hacer hace hago hizo dijo digo dice tener tienes tiene tenemos
puedo puede puedes poder quiero quieres quiere fui ir vas vamos estas estaba estoy estar esta
creo ahora luego despues entonces igual mismo tipo cosa cosas dia dias hora horas rato ahi aca
mañana manana tarde noche hola chao bye gracias vale verdad claro super`;
const STOP_EN = `a about after again all also am an and any are as at be because been before being
but by can could did do does doing don dont down for from get got had has have having he her here
him his how i if im in into is it its just know like me more my no not now of off ok okay on one
or our out over really right so some still than that thats the their them then there these they
this those to too u up us very was we well were what when where which who why will with would yeah
yes yep you your youre ur r lol oh ah um hmm haha hahaha go going gonna want wanna let lets see
think time today tomorrow night day good thanks thank hey hi bye sure yea ya`;
export const STOPWORDS = new Set(
  `${STOP_ES} ${STOP_EN}`.split(/\s+/).filter(Boolean),
);

// Palabras y frases cariñosas o de rutina: son lindas, pero no son
// "bromas internas" (además "te amo" ya tiene su propia estadística).
export const GENERIC_WORDS = new Set(
  `amo amor amorcito vida bebe baby babe love miss extrano extrana extranas corazon cielo
  buenos buenas buen dias noches morning night quiero adoro mucho muchisimo`.split(/\s+/).filter(Boolean),
);

// Palabras del día a día: aparecen en cualquier chat, no son "bromas internas".
const EVERYDAY = `casa llamada llamo llamar llamame mama papa mami papi mamá papá hermano hermana trabajo
oficina plata dinero comida almuerzo cena desayuno comer comiste cafe carro uber taxi calle ciudad
semana mes año ano hoy ayer lunes martes miercoles jueves viernes sabado domingo finde fin
mensaje mensajes foto fotos video audio celular telefono whatsapp link pdf documento pagina paginas archivo
avisas avisame aviso avise llegue llego llegaste llegas salgo sales sali saliste voy vengo viene
espera esperame momento minutos minuto segundo ratico ahorita listo lista bien mal mejor peor
cierto seguro obvio parece pienso sabes sabe saber digo dices decir hablamos hablar hablo
gente persona personas casa casita cama baño bano carro apto apartamento
home work call phone text message pic pics photo photos video money food lunch dinner breakfast
coffee car week month year yesterday monday tuesday wednesday thursday friday saturday sunday weekend
let know tell told said say says thing things stuff place people guy girl mom dad
need needs got get getting come coming went back still maybe probably actually literally`;
for (const w of EVERYDAY.split(/\s+/)) if (w) GENERIC_WORDS.add(w);

// ---------- Perdones (para el "wrapped de reconciliaciones") ----------
export const APOLOGY_REGEX =
  /\b(?:perdon(?:ame|a)?|perdoname|lo\s+siento|disculpa(?:me)?|disculpas|sorry|so+rry|i'?m\s+sorry|my\s+bad|forgive\s+me)\b/gu;

// Más lenguaje cotidiano (verbos conjugados, frases de cortesía) que se repite
// en cualquier chat y no es una broma interna.
const EVERYDAY_2 = `favor dije dijiste dijeron decia cuento conte contaste espero esperando esperamos
almorzar almorzaste almuerzo cenar cenamos desayunar desayunaste comimos comer comes
salir salimos saliendo entrar entro llegar llegando llegamos pasar paso pasa paso pasaste
pago pagar pague pagaste pagas cuenta cuentas precio cuanto cuesta comprar compre compraste
osea ósea sea igual bueno buenisimo buenisima genial perfecto perfecta excelente lindo linda
hermoso hermosa rico rica chevere bacano bacana mira miras mire viste vi veo vemos verte
hablamos hablaste hable llamame llamo llamaste llama llamada llamadas respuesta respondes respondi
min mins seg hora horas tarde temprano noche manana pronto rapido ya casi
siento sientes estas estamos estan estoy estaba estabas fue fuiste fuimos vas vamos voy van
puedes puedo podemos podria quieres quiero queria hacer haces hago hice hiciste hicimos
tengo tienes tenemos tenia tuve toca tocar toco necesito necesitas necesitamos
trabajo trabajar trabajando reunion clase clases universidad colegio oficina
please thanks told tell said saying wait waiting lunch dinner leave leaving arrive arrived
pay paid call called answer minute minutes hour hours sorry okay`;
for (const w of EVERYDAY_2.split(/\s+/)) if (w) GENERIC_WORDS.add(w.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));

// ---------- Nivel de drama (juguetón, nunca un diagnóstico) ----------
export const DRAMA_REGEX = new RegExp(
  [
    'brav[oa]s?', 'enojad[oa]s?', 'molest[oa]s?', 'ofendid[oa]s?', 'resentid[oa]',
    'estas\\s+bien', 'que\\s+te\\s+pasa', 'tenemos\\s+que\\s+hablar', 'hablemos',
    'como\\s+quieras', 'haz\\s+lo\\s+que\\s+quieras', 'no\\s+me\\s+hables', 'dejame\\s+en\\s+visto',
    'me\\s+dejaste\\s+en\\s+visto', 'nada\\s+nada', 'no\\s+pasa\\s+nada', 'ya\\s+no\\s+importa',
    'are\\s+you\\s+mad', 'we\\s+need\\s+to\\s+talk', 'whatever', 'nevermind', 'never\\s+mind', 'forget\\s+it',
  ].map((p) => `\\b${p}\\b`).join('|'),
  'g',
);
// Respuestas secas: el mensaje ENTERO es solo esto.
export const DRY_REPLIES = new Set(
  ['ok', 'ok.', 'okey', 'okay', 'k', 'vale', 'listo', 'listo.', 'bueno', 'bueno.', 'aja', 'ajá', 'mmm', 'mm', 'ya', 'ya.', 'fine', 'fine.', 'sure', 'whatever', 'como quieras', 'nada'],
);
// Emojis cariñosos para la temperatura del amor.
export const AFFECTION_EMOJI = /[\u2764\u2665]|\u{1F970}|\u{1F60D}|\u{1F618}|\u{1F617}|\u{1F619}|\u{1F61A}|[\u{1F493}-\u{1F49F}]|[\u{1F9E1}\u{1F90D}\u{1F90E}\u{1F5A4}\u{1F49A}\u{1F499}\u{1F49C}\u{1F49B}]|\u{1FA77}|\u{1FA75}|\u{1FA76}|\u{1F48B}|\u{1F339}|\u{1F63B}/u;

// ---------- Lugares (una ciudad no es una broma interna: "bogota") ----------
// Sin tildes y en minúscula, como quedan las palabras al normalizarse.
export const PLACES = new Set(`
colombia bogota medellin cali barranquilla cartagena bucaramanga pereira manizales armenia ibague
santa marta cucuta villavicencio pasto monteria neiva popayan tunja valledupar sincelejo riohacha
quibdo yopal florencia leticia san andres providencia zipaquira chia cajica sopo guatavita girardot
melgar anapoima villeta honda salento filandia jardin guatape rionegro envigado sabaneta bello itagui
palmira buga tulua cartago jamundi soacha funza mosquera madrid facatativa fusagasuga villa leyva
barichara mompox tayrona minca palomino capurgana bahia solano nuqui eje cafetero llanos
mexico cdmx guadalajara monterrey cancun tulum playa oaxaca puebla merida
peru lima cusco cuzco arequipa ecuador quito guayaquil cuenca venezuela caracas maracaibo valencia
chile santiago valparaiso argentina buenos aires cordoba mendoza rosario bariloche uruguay montevideo
paraguay asuncion bolivia paz brasil brazil rio sao paulo panama costa rica san jose guatemala
salvador honduras nicaragua cuba habana dominicana punta cana puerto rico juan
espana spain barcelona sevilla malaga ibiza mallorca francia france paris italia italy roma rome
milan venecia florencia londres london inglaterra england alemania germany berlin amsterdam
portugal lisboa lisbon europa europe usa eeuu estados unidos miami orlando york nueva ny nyc
angeles vegas chicago boston houston texas florida california canada toronto vancouver japon japan
tokio tokyo dubai australia sidney sydney
`.split(/\s+/).filter(Boolean));
