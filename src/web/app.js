// La página: landing → subir chat → ajustes → historias (vista previa) → pago → descargas.
// El chat se lee aquí, en el navegador. Al servidor solo van correo, código e idioma;
// y, después de pagar, números del chat y hasta 30 mensajes cortos para escribir la carta.

import { analyzeFile } from '../core/index.js';
import { renderSlides } from '../render/slides.js';
import { renderBook, TRIM_MM, BLEED_MM } from '../render/book.js';
import { MAX_PHOTOS, addPhotos, clearPhotos, loadPhotos, removePhoto, toDataUrls } from './photos.js';
import { shortNames, formatters, copy } from '../render/copy.js';
import { UI } from './i18n.js';
import { FREE_SLIDES, PRICE, DEMO_PAYMENTS } from './config.js';
import { createOrder, confirmOrder, checkCode, mountBoldButton, writeLetter } from './pay.js';

const $ = (s) => document.querySelector(s);
const FONT_BASE = new URL('../../assets/fonts', import.meta.url).href;
const STORE = 'lw-session-v1'; // se guarda SOLO en este celular, para volver del pago
const STORE_DAYS = 7;

const state = {
  lang: (localStorage.getItem('lw-lang') || (navigator.language || 'es')).startsWith('en') ? 'en' : 'es',
  stats: null,
  rel: 'pareja',
  names: {},
  jokes: null, // lo que escribió la persona (o eligió la IA). Nunca palabras sugeridas por conteo.
  letter: null, // la carta (texto), cuando ya se escribió
  letterLeft: null,
  paid: false,
  orderId: null,
  index: 0,
};
const t = () => UI[state.lang];

// ---------- idioma ----------
// Fotos del libro: ¿ya se mostraron? (se declaran aquí arriba porque applyLang las usa)
let photosShown = false;
let photoUrls = [];

function applyLang() {
  document.documentElement.lang = state.lang;
  for (const el of document.querySelectorAll('[data-t]')) {
    const v = t()[el.dataset.t];
    if (typeof v === 'string') el.textContent = v;
  }
  // Textos con enlaces (fijos, escritos por nosotros, nunca datos del usuario).
  for (const el of document.querySelectorAll('[data-th]')) el.innerHTML = t()[el.dataset.th] || '';
  $('#lang').textContent = t().langName;
  if (photosShown) showPhotos();
  $('#how').innerHTML = t().how.map(([a, b]) => `<li><b>${a}</b><span class="muted">${b}</span></li>`).join('');
  $('#get').innerHTML = t().get.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('');
  if (state.stats) {
    buildSetup();
    if ($('#story').classList.contains('on')) showStory(state.index);
    showAmount();
  }
}
$('#lang').onclick = () => {
  state.lang = state.lang === 'es' ? 'en' : 'es';
  localStorage.setItem('lw-lang', state.lang);
  save();
  applyLang();
};

// ---------- navegación ----------
function go(id) {
  for (const v of document.querySelectorAll('.view')) v.classList.toggle('on', v.id === id);
  if (id !== 'story') stopTimer();
  window.scrollTo(0, 0);
}
for (const b of document.querySelectorAll('.go-upload')) b.onclick = () => go('upload');
for (const b of document.querySelectorAll('.go-pay')) b.onclick = () => openPay();

// ---------- guardar en el celular (sin el chat: solo las estadísticas) ----------
function save() {
  if (!state.stats) return;
  const data = { v: 1, at: Date.now(), lang: state.lang, stats: state.stats, rel: state.rel, names: state.names, jokes: state.jokes, paid: state.paid, orderId: state.orderId, letter: state.letter, letterLeft: state.letterLeft };
  try {
    localStorage.setItem(STORE, JSON.stringify(data));
  } catch {
    /* sin espacio: no pasa nada */
  }
}
function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (!d || Date.now() - d.at > STORE_DAYS * 864e5) return false;
    Object.assign(state, { stats: d.stats, rel: d.rel, names: d.names, jokes: d.jokes, paid: d.paid, orderId: d.orderId, letter: d.letter ?? null, letterLeft: d.letterLeft ?? null });
    return true;
  } catch {
    return false;
  }
}

// ---------- subir ----------
const fileInput = $('#file');
const drop = $('#drop');
fileInput.onchange = () => fileInput.files[0] && handleFile(fileInput.files[0]);
drop.ondragover = (e) => (e.preventDefault(), drop.classList.add('over'));
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
};

async function handleFile(file) {
  const st = $('#uploadStatus');
  st.className = 'status';
  st.innerHTML = `<span class="spinner"></span>${t().reading}`;
  const r = await analyzeFile(file);
  fileInput.value = '';
  if (!r.ok) {
    st.className = 'status error';
    st.textContent = r.message[state.lang];
    return;
  }
  st.textContent = '';
  // Del chat solo se quedan las estadísticas; el texto completo se descarta aquí.
  state.stats = r.stats;
  state.rel = r.stats.participants.length > 2 ? 'grupo' : 'pareja';
  state.names = {};
  state.jokes = null;
  state.paid = false;
  state.orderId = null;
  save();
  buildSetup();
  go('setup');
}

// ---------- ajustes ----------
function buildSetup() {
  const s = state.stats;
  // Hay notas de voz pero el zip no traía los audios: se sugiere exportar con archivos.
  // Solo para chats de iPhone: en Android exportar con archivos recorta el chat a los últimos ~10.000 mensajes.
  $('#voiceTip').hidden = !(s.media?.audio?.total > 0 && !s.voiceTime && s.platform === 'ios');
  $('#rel').innerHTML = Object.entries(t().rel)
    .map(([k, v]) => `<button type="button" data-rel="${k}" aria-pressed="${k === state.rel}">${v}</button>`)
    .join('');
  for (const b of $('#rel').querySelectorAll('button')) {
    b.onclick = () => {
      state.rel = b.dataset.rel;
      save();
      buildSetup();
    };
  }
  const short = shortNames(s.participants, state.names);
  $('#names').innerHTML = s.participants
    .map((p, i) => `<label><span>${escapeHtml(p)}</span><input type="text" data-p="${i}" value="${escapeHtml(short[p])}" maxlength="24"></label>`)
    .join('');
  for (const inp of $('#names').querySelectorAll('input')) {
    inp.oninput = () => {
      const p = s.participants[+inp.dataset.p];
      if (inp.value.trim()) state.names[p] = inp.value.trim();
      else delete state.names[p];
      save();
    };
  }
  // Empieza vacío: no se sugieren palabras (contar palabras no reconoce una broma
  // y puede sacar marcas o nombres de otras personas).
  const jokes = state.jokes || [];
  $('#jokes').innerHTML = Array.from({ length: 2 }, (_, i) => `<input type="text" data-j="${i}" value="${escapeHtml(jokes[i] || '')}" maxlength="60" placeholder="${escapeHtml(i ? t().jokesPlaceholder2 : t().jokesPlaceholder)}" style="margin-bottom:8px">`).join('');
  for (const inp of $('#jokes').querySelectorAll('input')) {
    inp.oninput = () => {
      state.jokes = [...$('#jokes').querySelectorAll('input')].map((x) => x.value.trim()).filter(Boolean);
      save();
    };
  }
}
$('#toStory').onclick = () => {
  state.index = 0;
  go('story');
  showStory(0);
};

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

/** Estadísticas con los ajustes de la persona (bromas editadas). */
function statsForRender() {
  const s = state.stats;
  // La historia "Solo nosotros entendemos" solo usa lo que escribieron o lo que eligió la IA.
  return { ...s, insideJokes: { ...s.insideJokes, picks: (state.jokes || []).map((text) => ({ text })) } };
}
function slides({ animate }) {
  return renderSlides(statsForRender(), {
    lang: state.lang,
    relationship: state.rel,
    fontBase: FONT_BASE,
    names: state.names,
    year: 2026,
    animate,
  });
}

// ---------- reproductor ----------
let timer = null;
let current = [];
const DURATION = 7000;

function stopTimer() {
  clearTimeout(timer);
  timer = null;
}
function fit() {
  const iframe = $('#frame iframe');
  if (iframe) iframe.style.transform = `scale(${$('#player').clientWidth / 1080})`;
}
window.addEventListener('resize', fit);

function showStory(i) {
  current = slides({ animate: true });
  const n = current.length;
  state.index = Math.max(0, Math.min(i, n - 1));
  const locked = !state.paid && state.index >= FREE_SLIDES;
  $('#bars').innerHTML = current
    .map((_, k) => `<i class="${k < state.index ? 'done' : k === state.index ? 'now' : ''}" style="--dur:${DURATION}ms"><b></b></i>`)
    .join('');
  const frame = $('#frame');
  frame.classList.toggle('blur', locked);
  frame.innerHTML = '';
  const iframe = document.createElement('iframe');
  // Sin "sandbox": la slide necesita cargar las tipografías del mismo sitio.
  // Su contenido lo generamos nosotros y todo texto del chat va escapado.
  iframe.setAttribute('title', current[state.index].id);
  iframe.srcdoc = current[state.index].html;
  frame.appendChild(iframe);
  fit();
  $('#locked').hidden = !locked;
  $('#lockedText').textContent = t().lockedText(Math.max(0, n - FREE_SLIDES));
  $('#unlockBar').hidden = state.paid;
  $('#downloads').hidden = !state.paid;
  if (state.paid && !photosShown) {
    photosShown = true;
    showPhotos();
  }
  stopTimer();
  if (!locked && state.index < n - 1) timer = setTimeout(() => showStory(state.index + 1), DURATION);
  if (locked) $('#bars').querySelector('.now')?.classList.replace('now', 'done');
}
$('#prev').onclick = () => showStory(state.index - 1);
$('#next').onclick = () => showStory(state.index + 1);

// ---------- pago ----------
let appliedCode = null;

function showAmount(c = appliedCode) {
  const full = `$${PRICE.cop.toLocaleString('es-CO')}`;
  if (c && c.valid) {
    $('#amount').innerHTML = c.amount === 0 ? `<s>${full}</s>$0` : `<s>${full}</s>$${c.amount.toLocaleString('es-CO')} <small>COP</small>`;
    $('#payBtn').textContent = c.amount === 0 ? t().payGift : t().payButton;
  } else {
    $('#amount').innerHTML = `${full} <small>COP</small>`;
    $('#payBtn').textContent = t().payButton;
  }
}
function openPay() {
  if (state.paid) return showStory(0);
  appliedCode = null;
  $('#boldBox').innerHTML = '';
  $('#payForm').hidden = false;
  $('#payStatus').textContent = '';
  $('#code').value = '';
  $('#testBadge').hidden = !DEMO_PAYMENTS;
  showAmount();
  go('pay');
}
// Pagar, o usar un código (p. ej. el que MAVA le da a quien compró una joya).
$('#payBtn').onclick = () => startPay(null);
$('#codeBtn').onclick = async () => {
  const code = $('#code').value.trim().toUpperCase();
  const st = $('#payStatus');
  if (!code) {
    $('#code').focus();
    return;
  }
  if (!formReady()) return;
  $('#codeBtn').disabled = true;
  st.className = 'status';
  st.innerHTML = '<span class="spinner"></span>';
  try {
    const c = await checkCode(code);
    if (!c.valid) {
      st.className = 'status error';
      st.textContent = t().codeBad;
      return;
    }
    appliedCode = { ...c, code };
    showAmount();
    st.textContent = t().codeOk(c.percent);
    await startPay(code);
  } catch {
    st.className = 'status error';
    st.textContent = t().genericError;
  } finally {
    $('#codeBtn').disabled = false;
  }
};
$('#code').onkeydown = (e) => e.key === 'Enter' && $('#codeBtn').click();

/** Correo válido y casilla de aceptación marcada. */
function formReady() {
  const email = $('#email').value.trim();
  const st = $('#payStatus');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    st.className = 'status error';
    st.textContent = t().invalidEmail;
    $('#email').focus();
    return false;
  }
  if (!$('#consent').checked) {
    st.className = 'status error';
    st.textContent = t().consentNeeded;
    $('#consent').focus();
    return false;
  }
  return true;
}

async function startPay(code) {
  const email = $('#email').value.trim();
  const st = $('#payStatus');
  if (!formReady()) return;
  $('#payBtn').disabled = true;
  if (!code) {
    st.className = 'status';
    st.innerHTML = '<span class="spinner"></span>';
  }
  try {
    const order = await createOrder({ email, code, lang: state.lang });
    state.orderId = order.orderId;
    save();
    st.textContent = '';
    if (order.free) {
      onPaid(order.orderId);
      return;
    }
    $('#testBadge').hidden = !order.testMode;
    $('#payForm').hidden = true;
    const back = new URL(location.href);
    back.search = '';
    back.hash = '';
    mountBoldButton($('#boldBox'), order, { redirectUrl: back.href, lang: state.lang });
    watchPayment(order.orderId);
  } catch (e) {
    st.className = 'status error';
    st.textContent = e.code === 'invalid_code' ? t().codeBad : t().genericError;
  } finally {
    $('#payBtn').disabled = false;
  }
}

/** Pago confirmado: se desbloquea todo y se pide la carta. */
function onPaid(orderId) {
  state.paid = true;
  state.orderId = orderId;
  save();
  go('story');
  showStory(FREE_SLIDES);
  requestLetter();
}

// ---------- la carta con IA ----------
const LOVE_WORD = { es: { pareja: 'te amo', familia: 'te quiero', amistad: 'te quiero', grupo: 'las amo' }, en: { pareja: 'I love you', familia: 'I love you', amistad: 'love you', grupo: 'love you all' } };

/** Lo único que viaja para escribir la carta: números y hasta 30 mensajes cortos. */
function letterPayload() {
  const s = state.stats;
  const f = formatters(state.lang, { yearUnknown: state.stats?.yearUnknown });
  const nm = shortNames(s.participants, state.names);
  const top = (o) => { let b = null; for (const p of s.participants) if (b === null || (o[p] || 0) > (o[b] || 0)) b = p; return b && o[b] > 0 ? nm[b] : undefined; };
  const rt = s.responseTime;
  const ms = s.morningStarter;
  const facts = {
    year: 2026,
    span: f.years(s.period.spanDays),
    messages: s.totals.messages,
    firstDate: f.date(s.firstMessage?.date),
    firstAuthor: nm[s.firstMessage?.author],
    firstText: s.firstMessage?.text,
    loveCount: s.love.total,
    loveWord: LOVE_WORD[state.lang][state.rel],
    loveTop: top(s.love.perPerson),
    peakHour: f.hour(s.peakHour.hour),
    morningFirst: ms?.top && !ms.tie ? nm[ms.top] : undefined,
    streakDays: s.longestStreak?.days,
    recordDate: f.date(s.recordDay?.date),
    recordCount: s.recordDay?.count,
    laughs: s.laughs.total,
    laughsTop: top(s.laughs.perPerson),
    voiceNotes: s.media.audio.total,
    voiceTime: s.voiceTime ? f.talk(s.voiceTime.seconds) : undefined,
    photos: s.media.photo.total,
    favEmojis: s.participants.slice(0, 4).map((p) => s.emojis.perPerson[p]?.favorite && `${nm[p]} ${s.emojis.perPerson[p].favorite.emoji}`).filter(Boolean).join(', '),
    fastest: rt?.fastest ? nm[rt.fastest] : undefined,
    fastestTime: rt?.fastest ? f.duration(rt.perPerson[rt.fastest].medianMinutes) : undefined,
  };
  for (const k of Object.keys(facts)) if (facts[k] == null || facts[k] === '') delete facts[k];
  const snippets = (s.insideJokes?.repeatedMessages || []).slice(0, 30).map((m) => ({ text: String(m.text).slice(0, 120), count: m.count }));
  return { orderId: state.orderId, lang: state.lang, rel: state.rel, people: s.participants.map((p) => nm[p]), facts, snippets };
}

let letterBusy = false;
async function requestLetter({ again = false } = {}) {
  if (!state.paid || !state.orderId || letterBusy) return;
  if (state.letter && !again) return showLetter();
  letterBusy = true;
  showLetter({ writing: true });
  try {
    const r = await writeLetter(letterPayload());
    state.letter = r.letter;
    state.letterLeft = r.left;
    // Si la persona no editó la broma, se usa la que eligió la IA.
    if (!state.jokes?.length && r.jokes?.length) state.jokes = r.jokes;
    save();
    showLetter();
  } catch (e) {
    if (e.code === 'not_allowed') state.letterLeft = 0;
    showLetter({ error: true });
  } finally {
    letterBusy = false;
  }
}

function showLetter({ writing = false, error = false } = {}) {
  const box = $('#letterBox');
  if (!box) return;
  box.hidden = !state.paid;
  if (writing) {
    box.innerHTML = `<h3>${t().letterTitle}</h3><p class="status"><span class="spinner"></span>${t().letterWriting}</p>`;
    return;
  }
  const text = state.letter;
  const paras = text ? text.split(/\n\s*\n/).map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('') : '';
  const left = state.letterLeft;
  box.innerHTML = `<h3>${t().letterTitle}</h3>
    ${text ? `<div class="letter">${paras}</div><p class="muted small">${t().letterInBook}</p>` : ''}
    ${error ? `<p class="status error">${t().letterError}</p>` : ''}
    <div class="dl">
      ${text ? `<button class="btn" type="button" id="letterCopy">${t().letterCopy}</button>` : ''}
      ${!text && error && left !== 0 ? `<button class="btn" type="button" id="letterRetry">${t().letterRetry}</button>` : ''}
      ${text && left > 0 ? `<button class="link" type="button" id="letterAgain">${t().letterAnother(left)}</button>` : ''}
    </div>`;
  $('#letterCopy')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); $('#letterCopy').textContent = t().letterCopied; } catch { /* sin permiso */ }
  });
  $('#letterRetry')?.addEventListener('click', () => requestLetter({ again: true }));
  $('#letterAgain')?.addEventListener('click', () => requestLetter({ again: true }));
}

/**
 * Mientras la persona paga en la ventana de Bold, se le pregunta al servidor
 * cada pocos segundos si ya quedó pagado (hasta 20 minutos).
 */
let watching = null;
function watchPayment(orderId) {
  const started = Date.now();
  const id = Symbol();
  watching = id;
  const tick = async () => {
    if (watching !== id || state.paid || Date.now() - started > 20 * 60e3) return;
    try {
      const r = await confirmOrder(orderId);
      if (watching !== id) return;
      if (r.status === 'paid') {
        watching = null;
        paidNow(orderId);
        return;
      }
    } catch {
      /* se reintenta */
    }
    setTimeout(tick, 4000);
  };
  setTimeout(tick, 6000);
}

function paidNow(orderId) {
  if (state.paid) return;
  document.querySelectorAll('iframe[src*="bold.co"]').forEach((f) => f.closest('div[style]')?.remove?.());
  onPaid(orderId);
}

/**
 * Si quedó un pedido sin confirmar (p. ej. pagó en otra pestaña o en la app del
 * banco y Bold no la devolvió), se revisa al volver a esta pestaña o al abrir la
 * página otra vez, y si ya está pagado sigue directo a sus historias.
 */
let checkingPending = false;
async function checkPending() {
  if (state.paid || !state.orderId || !state.stats || checkingPending) return;
  checkingPending = true;
  try {
    const r = await confirmOrder(state.orderId);
    if (r.status === 'paid') paidNow(state.orderId);
  } catch {
    /* sin conexión: se intenta la próxima vez */
  } finally {
    checkingPending = false;
  }
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && checkPending());
addEventListener('pageshow', () => checkPending());
addEventListener('focus', () => checkPending());

/** Al volver de Bold: ?bold-order-id=…&bold-tx-status=… */
async function handleReturn(params) {
  const orderId = params.get('bold-order-id');
  history.replaceState(null, '', location.pathname);
  if (!restore() || !state.stats) {
    go('pay');
    $('#payForm').hidden = true;
    $('#payStatus').className = 'status error';
    $('#payStatus').textContent = t().lostSession;
    return;
  }
  applyLang();
  go('pay');
  $('#payForm').hidden = true;
  const st = $('#payStatus');
  st.className = 'status';
  st.innerHTML = `<span class="spinner"></span>${t().checking}`;
  // El estado de la URL no es definitivo: se le pregunta al servidor (que le pregunta a Bold).
  for (let i = 0; i < 8; i++) {
    let r;
    try {
      r = await confirmOrder(orderId);
    } catch {
      r = { status: 'unknown' };
    }
    if (r.status === 'paid') {
      paidNow(orderId);
      return;
    }
    if (r.status === 'rejected') break;
    await new Promise((res) => setTimeout(res, 2500 + i * 1500));
  }
  const rejected = /reject|fail|declin/i.test(params.get('bold-tx-status') || '');
  st.className = 'status error';
  st.innerHTML = `${rejected ? t().rejected : t().pending}<br><button class="btn small" type="button" id="retryPay">${t().retry}</button>`;
  $('#retryPay').onclick = () => openPay();
}

// ---------- descargas (todo se genera aquí, en el celular) ----------
function busy(on, msg = '') {
  for (const b of $('#downloads').querySelectorAll('button')) b.disabled = on;
  $('#dlStatus').innerHTML = on ? `<span class="spinner"></span>${msg}` : msg;
}
const fileBase = () => (state.lang === 'en' ? 'love-wrapped' : 'love-wrapped');

// ---------- fotos para el libro (solo en este navegador) ----------
async function showPhotos(msg = '') {
  const photos = await loadPhotos();
  photoUrls.forEach((u) => URL.revokeObjectURL(u));
  photoUrls = photos.map((p) => URL.createObjectURL(p.blob));
  $('#thumbs').innerHTML = photos
    .map((p, i) => `<div class="thumb"><img src="${photoUrls[i]}" alt=""><button type="button" data-id="${escapeHtml(p.id)}" aria-label="${escapeHtml(t().photosRemove)}">×</button></div>`)
    .join('');
  $('#thumbs').querySelectorAll('button').forEach((b) => (b.onclick = async () => {
    await removePhoto(b.dataset.id);
    showPhotos();
  }));
  $('#photosAddText').textContent = photos.length ? t().photosMore(photos.length, MAX_PHOTOS) : t().photosAdd;
  $('#photosAdd').hidden = photos.length >= MAX_PHOTOS;
  $('#photoInput').disabled = photos.length >= MAX_PHOTOS;
  $('#photosStatus').className = 'status';
  $('#photosStatus').textContent = msg || (photos.length ? t().photosCount(photos.length, MAX_PHOTOS) : '');
}
$('#photoInput').onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  $('#photosStatus').innerHTML = `<span class="spinner"></span>${t().photosWorking}`;
  $('#photoInput').disabled = true;
  const before = (await loadPhotos()).length;
  // Cada foto aparece apenas está lista, con el avance ("foto 3 de 20").
  const r = await addPhotos(files, before, async (done, total) => {
    await showPhotos();
    if (done < total) {
      $('#photosStatus').innerHTML = `<span class="spinner"></span>${t().photosProgress(done + 1, total)}`;
      $('#photoInput').disabled = true;
    }
  });
  const notes = [];
  if (r.skipped) notes.push(t().photosSkipped(r.skipped));
  if (r.full) notes.push(t().photosFull(MAX_PHOTOS));
  await showPhotos(notes.join(' '));
};

/** Si la carta con IA no está, el libro lleva una carta sencilla con sus números. */
function fallbackLetter() {
  const s = state.stats;
  const f = formatters(state.lang, { yearUnknown: state.stats?.yearUnknown });
  const nm = shortNames(s.participants, state.names);
  return copy(state.lang).letterFallback(s.participants.map((p) => nm[p]), f.years(s.period.spanDays), f.num(s.totals.messages), f.date(s.firstMessage?.date));
}

// ---------- guardar: historias + libro, y libro para imprenta ----------
// Se prepara todo primero (puede tardar) y luego se guarda con un toque nuevo:
// el iPhone solo deja compartir/guardar si el toque es reciente. Así se guardan
// las historias todas de una vez en Fotos, no una por una.
let ready = null; // { stories: [File], book: File|null, print: File|null }

function canShareFiles(files) {
  try {
    return !!(navigator.canShare && navigator.canShare({ files }));
  } catch {
    return false;
  }
}

async function buildStories(onStep) {
  const { slideToPng } = await import('./raster.js');
  const list = slides({ animate: false });
  const files = [];
  for (let i = 0; i < list.length; i++) {
    onStep(t().preparingStory(i + 1, list.length));
    const png = await slideToPng(list[i].html, { baseUrl: location.href });
    files.push(new File([png], `${fileBase()}-${String(i + 1).padStart(2, '0')}.png`, { type: 'image/png' }));
  }
  return files;
}

async function buildBook(print, onStep) {
  const [{ bookToJpegs }, { jpegsToPdf }] = await Promise.all([import('./raster.js'), import('./pdf.js')]);
  const photos = await toDataUrls(await loadPhotos()).catch(() => []);
  const html = renderBook(statsForRender(), { lang: state.lang, relationship: state.rel, fontBase: FONT_BASE, names: state.names, print, letter: state.letter || fallbackLetter(), photos });
  const pageMm = TRIM_MM + (print ? BLEED_MM * 2 : 0);
  const jpegs = await bookToJpegs(html, {
    pageMm,
    dpi: print ? 300 : 150,
    quality: print ? 0.92 : 0.85,
    baseUrl: location.href,
    onProgress: (x, y) => onStep(t().preparingPage(x, y)),
  });
  onStep('…');
  const pdf = await jpegsToPdf(jpegs, { pageMm, bleedMm: print ? BLEED_MM : 0, title: 'Love Wrapped by MAVA' });
  const name = `${fileBase()}-${print ? (state.lang === 'en' ? 'print' : 'imprenta') : state.lang === 'en' ? 'book' : 'libro'}.pdf`;
  return new File([pdf], name, { type: 'application/pdf' });
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function share(files) {
  try {
    await navigator.share({ files });
    return true;
  } catch (e) {
    if (e.name === 'AbortError') return true; // la persona cerró el menú
    return false;
  }
}

/** Muestra los botones para guardar lo que ya está listo (en celular). */
function showReady() {
  const box = $('#dlReady');
  const items = [];
  if (ready.stories?.length) items.push(['stories', t().saveStories(ready.stories.length)]);
  if (ready.book) items.push(['book', t().saveBook]);
  if (ready.print) items.push(['print', t().savePrint]);
  box.innerHTML = `<p class="ready-title">${escapeHtml(t().readyTitle)}</p>` + items.map(([k, label]) => `<button class="btn gold" type="button" data-save="${k}">${escapeHtml(label)}</button>`).join('');
  box.hidden = false;
  box.querySelectorAll('[data-save]').forEach((b) => (b.onclick = async () => {
    const k = b.dataset.save;
    const files = k === 'stories' ? ready.stories : [ready[k]];
    const ok = await share(files);
    if (!ok) files.forEach((f) => download(f, f.name)); // si el celular no deja compartir
    b.classList.remove('gold');
    b.textContent = `✓ ${b.textContent.replace(/^✓ /, '')}`;
  }));
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function prepareAndSave(kind) {
  if (!state.paid) return;
  $('#dlReady').hidden = true;
  try {
    ready = { stories: null, book: null, print: null };
    const step = (msg) => busy(true, msg);
    if (kind === 'all') {
      ready.stories = await buildStories(step);
      ready.book = await buildBook(false, step);
    } else {
      ready.print = await buildBook(true, step);
    }
    busy(false);
    const files = [...(ready.stories || []), ready.book, ready.print].filter(Boolean);
    const phone = matchMedia('(pointer: coarse)').matches;
    if (phone && canShareFiles(files)) {
      showReady(); // celular: un toque para las historias y otro para el PDF
    } else if (files.length > 1) {
      // Computador: un solo .zip con todo.
      const { makeZip } = await import('./zipwrite.js');
      download(await makeZip(files), `${fileBase()}.zip`);
      $('#dlStatus').textContent = t().savedZip;
    } else {
      download(files[0], files[0].name);
    }
  } catch (e) {
    console.error(e);
    busy(false, t().genericError);
  }
}
$('#dlAll').onclick = () => prepareAndSave('all');
$('#dlPrint').onclick = () => prepareAndSave('print');
$('#again').onclick = () => {
  localStorage.removeItem(STORE);
  clearPhotos();
  photosShown = false;
  ready = null;
  $('#dlReady').hidden = true;
  Object.assign(state, { stats: null, paid: false, orderId: null, jokes: null, names: {}, letter: null, letterLeft: null });
  go('upload');
};

// ---------- dentro de Instagram / Facebook / TikTok ----------
// Su navegador interno pierde el chat al salir a WhatsApp o al banco, y no deja
// guardar bien en Fotos. Se sugiere (sin obligar) abrir en Safari o Chrome.
function inAppBrowser() {
  const ua = navigator.userAgent || '';
  if (!/Instagram|FBAN|FBAV|FB_IAB|FBIOS|musical_ly|BytedanceWebview|TikTok/i.test(ua)) return null;
  return /iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Android/i.test(ua) ? 'android' : 'other';
}
function showInAppBanner() {
  const kind = inAppBrowser();
  if (!kind || sessionStorage.getItem('lw-inapp-ok')) return;
  const here = location.href.replace(/^https?:\/\//, '');
  $('#inappText').innerHTML = t().inAppText(kind);
  const open = $('#inappOpen');
  if (kind === 'ios') {
    open.href = `x-safari-https://${here}`;
    open.textContent = t().inAppSafari;
  } else if (kind === 'android') {
    open.href = `intent://${here}#Intent;scheme=https;package=com.android.chrome;end`;
    open.textContent = t().inAppChrome;
  } else open.hidden = true;
  $('#inapp').hidden = false;
  $('#inappClose').onclick = () => {
    sessionStorage.setItem('lw-inapp-ok', '1');
    $('#inapp').hidden = true;
  };
}
showInAppBanner();

// ---------- inicio ----------
applyLang();
const params = new URLSearchParams(location.search);
if (params.has('bold-order-id')) {
  handleReturn(params);
} else if (restore() && state.stats) {
  // Volvió a la página: se ofrece seguir donde iba.
  applyLang();
  if (state.paid) {
    go('story');
    showStory(0);
    requestLetter();
  } else {
    checkPending();
  }
}
